/**
 * 飞书多维表格 · 导出 CSV + API 全量写入
 *
 *   npx tsx scripts/seed-feishu-bitable.ts
 *   npx tsx scripts/seed-feishu-bitable.ts --push --all --replace
 */
import { mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import {
  createBitableTable,
  listBitableTables,
  seedBitableTable,
} from "@/lib/feishu/bitable-write";
import { getFeishuConfig } from "@/lib/feishu/config";
import { FEISHU_EXPORT_PACK, rowsToCsv } from "@/lib/feishu/seed-data";

loadEnvLocal(join(process.cwd(), ".env.local"));

const OUT_DIR = join(process.cwd(), "mock/feishu-export");
const ENV_PATH = join(process.cwd(), ".env.local");
const push = process.argv.includes("--push");
const pushAll = process.argv.includes("--all");
const replace = process.argv.includes("--replace");

const ENV_KEY_TO_CONFIG: Record<string, keyof ReturnType<typeof getFeishuConfig>["tables"]> = {
  FEISHU_TABLE_PRODUCTS: "products",
  FEISHU_TABLE_INSIGHT: "insight",
  FEISHU_TABLE_KOL_EXTERNAL: "kol_external",
  FEISHU_TABLE_KOL_HISTORICAL: "kol_historical",
  FEISHU_TABLE_BASELINE: "baseline",
  FEISHU_TABLE_USER_RESEARCH: "user_research",
  FEISHU_TABLE_CONTENT_ASSETS: "content_assets",
  FEISHU_TABLE_RAG_CHUNKS: "rag_chunks",
  FEISHU_TABLE_COMPLIANCE_RULES: "compliance_rules",
};

function loadEnvLocal(path: string) {
  try {
    const raw = readFileSync(path, "utf8");
    for (const line of raw.split("\n")) {
      const t = line.trim();
      if (!t || t.startsWith("#")) continue;
      const i = t.indexOf("=");
      if (i <= 0) continue;
      const key = t.slice(0, i).trim();
      const val = t.slice(i + 1).trim();
      if (!process.env[key]) process.env[key] = val;
    }
  } catch {
    /* ignore */
  }
}

function exportAllCsv() {
  mkdirSync(OUT_DIR, { recursive: true });
  console.log("— 导出飞书 CSV 包 —");
  for (const pack of FEISHU_EXPORT_PACK) {
    const rows = pack.builder() as Record<string, string>[];
    const path = join(OUT_DIR, pack.file);
    writeFileSync(path, rowsToCsv(rows, pack.headers), "utf8");
    console.log(`✓ ${pack.file} · ${rows.length} 条 · ${pack.agent}`);
  }
  console.log(`\n目录：${OUT_DIR}`);
}

function upsertEnvTableId(envKey: string, tableId: string) {
  process.env[envKey] = tableId;
  const line = `${envKey}=${tableId}`;
  try {
    let raw = readFileSync(ENV_PATH, "utf8");
    const re = new RegExp(`^${envKey}=.*$`, "m");
    if (re.test(raw)) {
      raw = raw.replace(re, line);
    } else {
      raw = raw.trimEnd() + `\n${line}\n`;
    }
    writeFileSync(ENV_PATH, raw, "utf8");
  } catch {
    console.warn(`⚠ 未能写入 ${envKey} 到 .env.local，请手动添加：${line}`);
  }
}

async function resolveTableId(
  pack: (typeof FEISHU_EXPORT_PACK)[number],
  existingTables: Array<{ table_id: string; name: string }>,
  configuredId: string | undefined
): Promise<string> {
  if (configuredId) return configuredId;

  const byName = existingTables.find((t) => t.name === pack.tableName);
  if (byName) {
    upsertEnvTableId(pack.envKey, byName.table_id);
    console.log(`  ↳ 复用已有表「${pack.tableName}」${byName.table_id}`);
    return byName.table_id;
  }

  const tableId = await createBitableTable(pack.tableName, pack.headers);
  upsertEnvTableId(pack.envKey, tableId);
  console.log(`  ↳ 新建表「${pack.tableName}」${tableId}`);
  return tableId;
}

async function pushAllTables() {
  const cfg = getFeishuConfig();
  if (!cfg.configured) {
    console.error("未配置飞书凭证");
    process.exit(1);
  }

  console.log("\n— API 全量写入飞书 Base —");
  if (replace) console.log("模式：replace（每张表先清空再写入）");

  let tables = await listBitableTables();
  const results: Array<{ name: string; tableId: string; deleted: number; created: number }> = [];

  const packs = pushAll
    ? FEISHU_EXPORT_PACK
    : FEISHU_EXPORT_PACK.filter((p) => p.envKey === "FEISHU_TABLE_PRODUCTS");

  for (const pack of packs) {
    const configKey = ENV_KEY_TO_CONFIG[pack.envKey];
    const configuredId = cfg.tables[configKey];
    console.log(`\n▶ ${pack.tableName}`);

    const tableId = await resolveTableId(pack, tables, configuredId);
    const rows = pack.builder() as Record<string, string>[];
    const { deleted, created } = await seedBitableTable(tableId, pack.headers, rows, {
      replace: replace || pack.envKey === "FEISHU_TABLE_PRODUCTS",
    });

    results.push({ name: pack.tableName, tableId, deleted, created });
    console.log(`✓ 删除 ${deleted} 条 · 写入 ${created} 条`);

    tables = await listBitableTables();
  }

  console.log("\n— 写入汇总 —");
  for (const r of results) {
    console.log(`${r.name} (${r.tableId}) · ${r.created} 条`);
  }
  console.log("\n.env.local 已更新各 FEISHU_TABLE_* 表 ID");
}

async function main() {
  exportAllCsv();
  if (push) {
    try {
      await pushAllTables();
    } catch (e) {
      console.error(e instanceof Error ? e.message : e);
      process.exit(1);
    }
  } else {
    console.log("\n执行全量 API 写入：npx tsx scripts/seed-feishu-bitable.ts --push --all --replace");
  }
}

main();
