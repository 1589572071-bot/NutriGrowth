import type { AgentPromptKind } from "@/lib/prompts/types";
import type { AgentPromptTemplate } from "@/prompts/types";

interface PromptFrontmatter {
  agent: AgentPromptKind;
  role: string;
  system_suffix?: string;
  db_slices: string[];
  assembly?: "json_blocks" | "variable";
}

/** 解析 prompts/agents/*.prompt.md（YAML frontmatter + Markdown 正文） */
export function parsePromptMarkdown(source: string): AgentPromptTemplate {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
  if (!match) {
    throw new Error("Prompt markdown 须以 YAML frontmatter 开头（--- ... ---）");
  }

  const meta = parseFrontmatter(match[1]);
  const body = match[2].trim();
  const sections = splitPromptSections(body);

  const systemSuffix = meta.system_suffix?.trim();
  const system = systemSuffix ? `${meta.role.trim()}\n\n${systemSuffix}` : meta.role.trim();

  return {
    agent: meta.agent,
    role: meta.role.trim(),
    system,
    cotSteps: sections.cot ?? "",
    inputSpec: sections.input ?? "",
    outputSpec: sections.output ?? "",
    frontendMapping: sections.frontend ?? "",
    userTasks: body,
    dbSlices: meta.db_slices,
    assembly: meta.assembly ?? "json_blocks",
  };
}

function parseFrontmatter(raw: string): PromptFrontmatter {
  const lines = raw.split(/\r?\n/);
  let agent: AgentPromptKind | undefined;
  let role: string | undefined;
  let system_suffix: string | undefined;
  let assembly: "json_blocks" | "variable" | undefined;
  const db_slices: string[] = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      i += 1;
      continue;
    }

    if (trimmed.startsWith("agent:")) {
      agent = trimmed.slice("agent:".length).trim().replace(/^["']|["']$/g, "") as AgentPromptKind;
      i += 1;
      continue;
    }

    if (trimmed.startsWith("role:")) {
      const inline = trimmed.slice("role:".length).trim();
      if (inline && inline !== "|") {
        role = inline.replace(/^["']|["']$/g, "");
        i += 1;
        continue;
      }
      const { block, nextIndex } = readBlockScalar(lines, i + 1);
      role = block;
      i = nextIndex;
      continue;
    }

    if (trimmed.startsWith("system_suffix:")) {
      const inline = trimmed.slice("system_suffix:".length).trim();
      if (inline && inline !== "|") {
        system_suffix = inline.replace(/^["']|["']$/g, "");
        i += 1;
        continue;
      }
      const { block, nextIndex } = readBlockScalar(lines, i + 1);
      system_suffix = block;
      i = nextIndex;
      continue;
    }

    if (trimmed.startsWith("assembly:")) {
      const mode = trimmed.slice("assembly:".length).trim().replace(/^["']|["']$/g, "");
      if (mode === "variable" || mode === "json_blocks") assembly = mode;
      i += 1;
      continue;
    }

    if (trimmed.startsWith("db_slices:")) {
      i += 1;
      while (i < lines.length && /^\s+-\s+/.test(lines[i])) {
        db_slices.push(lines[i].replace(/^\s+-\s+/, "").trim().replace(/^["']|["']$/g, ""));
        i += 1;
      }
      continue;
    }

    i += 1;
  }

  if (!agent || !role) {
    throw new Error("Prompt frontmatter 缺少 agent 或 role");
  }

  return { agent, role, system_suffix, db_slices, assembly };
}

function readBlockScalar(
  lines: string[],
  start: number
): { block: string; nextIndex: number } {
  const block: string[] = [];
  let i = start;
  while (i < lines.length) {
    if (lines[i].trim() === "" && block.length === 0) {
      i += 1;
      continue;
    }
    if (/^[a-z_]+:/.test(lines[i]) && !/^\s/.test(lines[i])) {
      break;
    }
    block.push(lines[i].replace(/^\s{2}/, ""));
    i += 1;
  }
  return { block: block.join("\n").trimEnd(), nextIndex: i };
}

function splitPromptSections(body: string): {
  cot?: string;
  input?: string;
  output?: string;
  frontend?: string;
} {
  const parts = body.split(/\n(?=## )/).map((p) => p.trim()).filter(Boolean);
  const result: { cot?: string; input?: string; output?: string; frontend?: string } = {};

  for (const part of parts) {
    if (/^## 思维链/.test(part)) result.cot = part;
    else if (/^## 输入/.test(part)) result.input = part;
    else if (/^## 输出/.test(part)) result.output = part;
    else if (/^## 前端映射/.test(part)) result.frontend = part;
  }

  return result;
}
