import {
  getTenantAccessToken,
  listBitableRecords,
  type BitableRecord,
} from "@/lib/feishu/client";
import { assertFeishuConfigured } from "@/lib/feishu/config";

interface FieldItem {
  field_id: string;
  field_name: string;
  type: number;
}

interface ListFieldsResponse {
  code: number;
  msg: string;
  data?: { items?: FieldItem[]; has_more?: boolean; page_token?: string };
}

interface BatchCreateResponse {
  code: number;
  msg: string;
  data?: { records?: BitableRecord[] };
}

async function authFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const cfg = assertFeishuConfigured();
  const token = await getTenantAccessToken();
  const res = await fetch(`${cfg.apiBase}${url}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8",
      ...init?.headers,
    },
  });
  const payload = (await res.json()) as T;
  return payload;
}

export async function listBitableFields(tableId: string): Promise<FieldItem[]> {
  const cfg = assertFeishuConfigured();
  const items: FieldItem[] = [];
  let pageToken: string | undefined;

  do {
    const qs = new URLSearchParams({ page_size: "100" });
    if (pageToken) qs.set("page_token", pageToken);
    const payload = await authFetch<ListFieldsResponse>(
      `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/fields?${qs}`
    );
    if (payload.code !== 0) {
      throw new Error(`读取字段失败: ${payload.msg}`);
    }
    items.push(...(payload.data?.items ?? []));
    pageToken = payload.data?.has_more ? payload.data.page_token : undefined;
  } while (pageToken);

  return items;
}

/** type 1 = 多行文本 */
export async function ensureBitableTextFields(
  tableId: string,
  fieldNames: string[]
): Promise<Map<string, string>> {
  const existing = await listBitableFields(tableId);
  const map = new Map(existing.map((f) => [f.field_name, f.field_id]));
  const cfg = assertFeishuConfigured();

  for (const name of fieldNames) {
    if (map.has(name)) continue;
    const payload = await authFetch<{ code: number; msg: string; data?: { field: FieldItem } }>(
      `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/fields`,
      {
        method: "POST",
        body: JSON.stringify({ field_name: name, type: 1 }),
      }
    );
    if (payload.code !== 0) {
      throw new Error(`创建字段「${name}」失败: ${payload.msg}`);
    }
    if (payload.data?.field) map.set(name, payload.data.field.field_id);
  }

  return map;
}

export async function batchCreateBitableRecords(
  tableId: string,
  records: Array<Record<string, unknown>>
): Promise<number> {
  if (records.length === 0) return 0;
  const cfg = assertFeishuConfigured();
  let created = 0;

  for (let i = 0; i < records.length; i += 500) {
    const chunk = records.slice(i, i + 500);
    const payload = await authFetch<BatchCreateResponse>(
      `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/records/batch_create`,
      {
        method: "POST",
        body: JSON.stringify({ records: chunk.map((fields) => ({ fields })) }),
      }
    );
    if (payload.code !== 0) {
      throw new Error(`批量写入失败: ${payload.msg}`);
    }
    created += payload.data?.records?.length ?? chunk.length;
  }

  return created;
}

interface ListTablesResponse {
  code: number;
  msg: string;
  data?: { items?: Array<{ table_id: string; name: string }>; has_more?: boolean; page_token?: string };
}

interface CreateTableResponse {
  code: number;
  msg: string;
  data?: { table_id?: string; default_view_id?: string; field_id_list?: string[] };
}

interface BatchDeleteResponse {
  code: number;
  msg: string;
}

export async function listBitableTables(): Promise<Array<{ table_id: string; name: string }>> {
  const cfg = assertFeishuConfigured();
  const items: Array<{ table_id: string; name: string }> = [];
  let pageToken: string | undefined;

  do {
    const qs = new URLSearchParams({ page_size: "100" });
    if (pageToken) qs.set("page_token", pageToken);
    const payload = await authFetch<ListTablesResponse>(
      `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables?${qs}`
    );
    if (payload.code !== 0) {
      throw new Error(`读取数据表列表失败: ${payload.msg}`);
    }
    items.push(...(payload.data?.items ?? []));
    pageToken = payload.data?.has_more ? payload.data.page_token : undefined;
  } while (pageToken);

  return items;
}

/** 新建数据表（首列 + ensure 其余列） */
export async function createBitableTable(
  name: string,
  fieldNames: readonly string[]
): Promise<string> {
  const cfg = assertFeishuConfigured();
  const first = fieldNames[0];
  if (!first) throw new Error("至少需要一个字段");

  const payload = await authFetch<CreateTableResponse>(
    `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables`,
    {
      method: "POST",
      body: JSON.stringify({
        table: {
          name,
          fields: [{ field_name: first, type: 1 }],
        },
      }),
    }
  );
  if (payload.code !== 0 || !payload.data?.table_id) {
    throw new Error(`创建数据表「${name}」失败: ${payload.msg}`);
  }

  const tableId = payload.data.table_id;
  if (fieldNames.length > 1) {
    await ensureBitableTextFields(tableId, [...fieldNames]);
  }
  return tableId;
}

export async function batchDeleteBitableRecords(
  tableId: string,
  recordIds: string[]
): Promise<number> {
  if (recordIds.length === 0) return 0;
  const cfg = assertFeishuConfigured();
  let deleted = 0;

  for (let i = 0; i < recordIds.length; i += 500) {
    const chunk = recordIds.slice(i, i + 500);
    const payload = await authFetch<BatchDeleteResponse>(
      `/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/records/batch_delete`,
      {
        method: "POST",
        body: JSON.stringify({ records: chunk }),
      }
    );
    if (payload.code !== 0) {
      throw new Error(`批量删除失败: ${payload.msg}`);
    }
    deleted += chunk.length;
  }

  return deleted;
}

/** 清空表内全部记录 */
export async function clearBitableTable(tableId: string): Promise<number> {
  const records = await listBitableRecords(tableId);
  return batchDeleteBitableRecords(
    tableId,
    records.map((r) => r.record_id)
  );
}

function isEmptyRecord(record: BitableRecord): boolean {
  const fields = record.fields ?? {};
  return Object.keys(fields).length === 0;
}

/** 删除空行（fields 为空） */
export async function deleteEmptyBitableRecords(tableId: string): Promise<number> {
  const records = await listBitableRecords(tableId);
  const emptyIds = records.filter(isEmptyRecord).map((r) => r.record_id);
  return batchDeleteBitableRecords(tableId, emptyIds);
}

/** 确保字段存在后写入；replace=true 时先清空再写入 */
export async function seedBitableTable(
  tableId: string,
  fieldNames: readonly string[],
  rows: Array<Record<string, string>>,
  options?: { replace?: boolean; deleteEmptyOnly?: boolean }
): Promise<{ deleted: number; created: number }> {
  await ensureBitableTextFields(tableId, [...fieldNames]);

  let deleted = 0;
  if (options?.replace) {
    deleted = await clearBitableTable(tableId);
  } else if (options?.deleteEmptyOnly) {
    deleted = await deleteEmptyBitableRecords(tableId);
  }

  const created = await batchCreateBitableRecords(tableId, rows);
  return { deleted, created };
}
