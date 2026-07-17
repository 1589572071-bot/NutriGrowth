import {
  USER_RESEARCH_FIELD_NAMES,
  mapBitableRecordsToUserResearch,
  userResearchToFeishuFields,
} from "@/lib/feishu/adapters/user-research";
import {
  batchCreateBitableRecords,
  ensureBitableTextFields,
} from "@/lib/feishu/bitable-write";
import { listBitableRecords } from "@/lib/feishu/client";
import { assertFeishuConfigured, FeishuNotConfiguredError, getFeishuConfig } from "@/lib/feishu/config";
import { getFeishuSyncSnapshot, updateFeishuSyncSnapshot } from "@/lib/feishu/sync-cache";
import { getUserResearchForProduct } from "@/lib/feishu/user-research-for-agent";
import userResearchSeed from "@/mock/agent-db/library/user-research-seed.json";
import type { UserResearchFormInput, UserResearchRecord } from "@/lib/types/user-research";
import { NextResponse } from "next/server";

function newResearchId(productId: string): string {
  const slug = productId.replace(/[^a-z0-9]/gi, "").slice(0, 12);
  return `ur_${slug}_${Date.now().toString(36)}`;
}

async function refreshUserResearchCache(): Promise<UserResearchRecord[]> {
  const cfg = assertFeishuConfigured();
  const tableId = cfg.tables.user_research;
  if (!tableId) return [];
  const records = await listBitableRecords(tableId);
  const user_research = mapBitableRecordsToUserResearch(records);
  updateFeishuSyncSnapshot({ user_research });
  return user_research;
}

function listAllRecords(): UserResearchRecord[] {
  const snap = getFeishuSyncSnapshot();
  if (snap.user_research.length > 0) return snap.user_research;
  return userResearchSeed as UserResearchRecord[];
}

/** GET /api/feishu/user-research?product_id= — 列表（飞书同步缓存 · 否则 mock seed） */
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const productId = searchParams.get("product_id")?.trim() ?? "";

  const records = productId
    ? getUserResearchForProduct(productId)
    : listAllRecords();

  return NextResponse.json({
    product_id: productId || null,
    total: records.length,
    records,
    source: records.some((r) => r.source_record_id) ? "feishu_bitable" : "mock/agent-db",
  });
}

/** POST /api/feishu/user-research — 运营录入 · 写入飞书「用户调研」表 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as UserResearchFormInput;

    if (!body.product_id?.trim()) {
      return NextResponse.json({ error: "请选择产品" }, { status: 400 });
    }
    if (!body.verbatim_quote?.trim() && !body.pain_summary?.trim()) {
      return NextResponse.json({ error: "请填写原话摘录或痛点摘要" }, { status: 400 });
    }
    if (!body.submitted_by?.trim()) {
      return NextResponse.json({ error: "请填写录入人" }, { status: 400 });
    }

    const cfg = getFeishuConfig();
    if (!cfg.configured) {
      return NextResponse.json({ error: "未配置飞书凭证", code: "FEISHU_NOT_CONFIGURED" }, { status: 503 });
    }

    const tableId = cfg.tables.user_research;
    if (!tableId) {
      return NextResponse.json(
        {
          error: "未配置 FEISHU_TABLE_USER_RESEARCH，请先运行 seed 脚本创建「用户调研」表",
          code: "TABLE_NOT_CONFIGURED",
        },
        { status: 503 }
      );
    }

    const record: Omit<UserResearchRecord, "source_record_id" | "synced_at"> = {
      research_id: newResearchId(body.product_id),
      product_id: body.product_id.trim(),
      research_date: body.research_date?.trim() || new Date().toISOString().slice(0, 10),
      city: body.city?.trim() || "—",
      channel: body.channel?.trim() || "线下调研",
      audience_desc: body.audience_desc?.trim() || "",
      verbatim_quote: body.verbatim_quote?.trim() || "",
      pain_summary: body.pain_summary?.trim() || "",
      scenario: body.scenario?.trim() || "",
      submitted_by: body.submitted_by.trim(),
      status: "pending",
    };

    await ensureBitableTextFields(tableId, [...USER_RESEARCH_FIELD_NAMES]);
    await batchCreateBitableRecords(tableId, [userResearchToFeishuFields(record)]);
    const cached = await refreshUserResearchCache();

    return NextResponse.json({
      ok: true,
      message: "已写入飞书「用户调研」表 · 下次运行洞察 Agent 将引用此条一手调研",
      record,
      total_in_cache: cached.length,
    });
  } catch (e) {
    if (e instanceof FeishuNotConfiguredError) {
      return NextResponse.json({ error: e.message, code: e.code }, { status: 503 });
    }
    const message = e instanceof Error ? e.message : "录入失败";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
