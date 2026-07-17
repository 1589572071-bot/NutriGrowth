import { assertFeishuConfigured, getFeishuConfig } from "@/lib/feishu/config";

interface TenantTokenResponse {
  code: number;
  msg: string;
  tenant_access_token?: string;
  expire?: number;
}

interface BitableListResponse {
  code: number;
  msg: string;
  data?: {
    has_more?: boolean;
    page_token?: string;
    items?: BitableRecord[];
  };
}

export interface BitableRecord {
  record_id: string;
  fields: Record<string, unknown>;
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  let payload: T;
  try {
    payload = JSON.parse(text) as T;
  } catch {
    throw new Error(`飞书 API 非 JSON 响应 (${res.status}): ${text.slice(0, 200)}`);
  }
  return payload;
}

/** 获取 tenant_access_token（内存缓存） */
export async function getTenantAccessToken(): Promise<string> {
  const cfg = assertFeishuConfigured();
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }

  const payload = await fetchJson<TenantTokenResponse>(
    `${cfg.apiBase}/open-apis/auth/v3/tenant_access_token/internal`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: cfg.appId,
        app_secret: cfg.appSecret,
      }),
    }
  );

  if (payload.code !== 0 || !payload.tenant_access_token) {
    throw new Error(`飞书鉴权失败: ${payload.msg || payload.code}`);
  }

  cachedToken = {
    token: payload.tenant_access_token,
    expiresAt: now + (payload.expire ?? 7200) * 1000,
  };
  return cachedToken.token;
}

/** 分页拉取多维表格全部记录 */
export async function listBitableRecords(tableId: string): Promise<BitableRecord[]> {
  const cfg = assertFeishuConfigured();
  if (!tableId) throw new Error("未配置 table_id");

  const token = await getTenantAccessToken();
  const records: BitableRecord[] = [];
  let pageToken: string | undefined;

  do {
    const url = new URL(
      `${cfg.apiBase}/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/records`
    );
    url.searchParams.set("page_size", "500");
    if (pageToken) url.searchParams.set("page_token", pageToken);

    const payload = await fetchJson<BitableListResponse>(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (payload.code !== 0) {
      throw new Error(`飞书 Bitable 读取失败: ${payload.msg || payload.code}`);
    }

    records.push(...(payload.data?.items ?? []));
    pageToken = payload.data?.has_more ? payload.data.page_token : undefined;
  } while (pageToken);

  return records;
}

/** 探测连通性 */
export async function probeFeishuConnection(): Promise<{
  ok: boolean;
  message: string;
  tables: Record<string, boolean>;
}> {
  const cfg = getFeishuConfig();
  if (!cfg.configured) {
    return { ok: false, message: "未配置飞书凭证", tables: {} };
  }

  try {
    await getTenantAccessToken();
    const tables: Record<string, boolean> = {};
    for (const [key, tableId] of Object.entries(cfg.tables)) {
      if (!tableId) continue;
      try {
        const token = await getTenantAccessToken();
        const url = `${cfg.apiBase}/open-apis/bitable/v1/apps/${cfg.bitableAppToken}/tables/${tableId}/records?page_size=1`;
        const payload = await fetchJson<BitableListResponse>(url, {
          headers: { Authorization: `Bearer ${token}` },
        });
        tables[key] = payload.code === 0;
      } catch {
        tables[key] = false;
      }
    }
    return { ok: true, message: "飞书鉴权成功", tables };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "飞书连接失败",
      tables: {},
    };
  }
}
