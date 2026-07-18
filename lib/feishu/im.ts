import { getFeishuConfig } from "@/lib/feishu/config";

interface TenantTokenResponse {
  code: number;
  msg: string;
  tenant_access_token?: string;
  expire?: number;
}

interface SendMessageResponse {
  code: number;
  msg: string;
  data?: {
    message_id?: string;
    chat_id?: string;
  };
}

export class FeishuMessagingNotConfiguredError extends Error {
  code = "FEISHU_MESSAGING_NOT_CONFIGURED" as const;
  constructor(
    message = "未配置飞书应用凭证，请在 .env.local 设置 FEISHU_APP_ID、FEISHU_APP_SECRET"
  ) {
    super(message);
    this.name = "FeishuMessagingNotConfiguredError";
  }
}

let cachedToken: { token: string; expiresAt: number } | null = null;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const text = await res.text();
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`飞书 API 非 JSON 响应 (${res.status}): ${text.slice(0, 200)}`);
  }
}

/**
 * 获取 tenant_access_token（IM 消息用）。
 * 仅需 FEISHU_APP_ID / FEISHU_APP_SECRET，不依赖多维表格配置。
 */
async function getMessagingToken(): Promise<string> {
  const cfg = getFeishuConfig();
  if (!cfg.appId || !cfg.appSecret) {
    throw new FeishuMessagingNotConfiguredError();
  }

  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 60_000) {
    return cachedToken.token;
  }

  const payload = await fetchJson<TenantTokenResponse>(
    `${cfg.apiBase}/open-apis/auth/v3/tenant_access_token/internal`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ app_id: cfg.appId, app_secret: cfg.appSecret }),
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

export interface FeishuContact {
  openId: string;
  name: string;
  email?: string;
  mobile?: string;
  avatar?: string;
  department?: string;
}

interface ContactListResponse {
  code: number;
  msg: string;
  data?: {
    has_more?: boolean;
    page_token?: string;
    items?: Array<{
      open_id?: string;
      name?: string;
      email?: string;
      mobile?: string;
      avatar?: { avatar_72?: string; avatar_240?: string };
    }>;
  };
}

interface ContactScopesResponse {
  code: number;
  msg: string;
  data?: {
    user_ids?: string[];
    department_ids?: string[];
  };
}

interface ContactBatchResponse {
  code: number;
  msg: string;
  data?: {
    items?: Array<{
      open_id?: string;
      name?: string;
      email?: string;
      mobile?: string;
      avatar?: { avatar_72?: string; avatar_240?: string };
    }>;
  };
}

/** 应用通讯录可用范围较窄时，从 scopes + batch 拉取联系人 */
async function listFeishuContactsFromScope(token: string, query?: string): Promise<FeishuContact[]> {
  const cfg = getFeishuConfig();
  const scopes = await fetchJson<ContactScopesResponse>(
    `${cfg.apiBase}/open-apis/contact/v3/scopes`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (scopes.code !== 0) {
    throw new Error(`飞书通讯录范围读取失败: ${scopes.msg || scopes.code}`);
  }

  const openIds = scopes.data?.user_ids ?? [];
  if (openIds.length === 0) return [];

  const batch = await fetchJson<ContactBatchResponse>(
    `${cfg.apiBase}/open-apis/contact/v3/users/batch?user_id_type=open_id&${openIds
      .map((id) => `user_ids=${encodeURIComponent(id)}`)
      .join("&")}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (batch.code !== 0) {
    throw new Error(`飞书通讯录读取失败: ${batch.msg || batch.code}`);
  }

  const contacts: FeishuContact[] = [];
  for (const u of batch.data?.items ?? []) {
    if (!u.open_id || !u.name) continue;
    contacts.push({
      openId: u.open_id,
      name: u.name,
      email: u.email,
      mobile: u.mobile,
      avatar: u.avatar?.avatar_72,
    });
  }

  const q = query?.trim().toLowerCase();
  return q
    ? contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email?.toLowerCase().includes(q) ?? false)
      )
    : contacts;
}

/**
 * 通过通讯录部门拉取联系人（tenant_access_token）。
 * 需应用开通「以应用身份读取通讯录 contact:user.base:readonly」等权限。
 * @param query 可选，按姓名/邮箱子串过滤
 * @param departmentId 部门 ID，默认根部门 "0"
 */
export async function listFeishuContacts(
  query?: string,
  departmentId = "0"
): Promise<FeishuContact[]> {
  const cfg = getFeishuConfig();
  const token = await getMessagingToken();

  const contacts: FeishuContact[] = [];
  let pageToken: string | undefined;
  let pages = 0;
  const MAX_PAGES = 6;

  do {
    const url = new URL(`${cfg.apiBase}/open-apis/contact/v3/users/find_by_department`);
    url.searchParams.set("department_id", departmentId);
    url.searchParams.set("user_id_type", "open_id");
    url.searchParams.set("page_size", "50");
    if (pageToken) url.searchParams.set("page_token", pageToken);

    const payload = await fetchJson<ContactListResponse>(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (payload.code !== 0) {
      // 应用通讯录范围未含部门时，回退到 scopes 内可见用户
      if (payload.msg?.includes("no dept authority") || payload.code === 40004) {
        return listFeishuContactsFromScope(token, query);
      }
      throw new Error(`飞书通讯录读取失败: ${payload.msg || payload.code}`);
    }

    for (const u of payload.data?.items ?? []) {
      if (!u.open_id || !u.name) continue;
      contacts.push({
        openId: u.open_id,
        name: u.name,
        email: u.email,
        mobile: u.mobile,
        avatar: u.avatar?.avatar_72,
      });
    }

    pageToken = payload.data?.has_more ? payload.data.page_token : undefined;
    pages += 1;
  } while (pageToken && pages < MAX_PAGES);

  const q = query?.trim().toLowerCase();
  const filtered = q
    ? contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.email?.toLowerCase().includes(q) ?? false)
      )
    : contacts;

  return filtered;
}

export type FeishuMsgType = "text" | "post" | "interactive";

export interface SendFeishuMessageInput {
  /** 接收方 ID（open_id / user_id / union_id / email / chat_id） */
  receiveId: string;
  /** 与 receiveId 对应的类型，默认取配置（open_id） */
  receiveIdType?: string;
  msgType: FeishuMsgType;
  /** 结构化消息内容，将被序列化为飞书要求的 content 字符串 */
  content: Record<string, unknown>;
}

export interface SendFeishuMessageResult {
  messageId?: string;
  chatId?: string;
}

/**
 * 发送飞书 IM 消息到联系人 / 群。
 * 需应用开通「获取与发送单聊、群组消息 im:message」权限。
 * 参考：POST /open-apis/im/v1/messages?receive_id_type=<type>
 */
export async function sendFeishuMessage(
  input: SendFeishuMessageInput
): Promise<SendFeishuMessageResult> {
  const cfg = getFeishuConfig();
  const receiveIdType = input.receiveIdType || cfg.messaging.receiveIdType || "open_id";
  const token = await getMessagingToken();

  const url = new URL(`${cfg.apiBase}/open-apis/im/v1/messages`);
  url.searchParams.set("receive_id_type", receiveIdType);

  const payload = await fetchJson<SendMessageResponse>(url.toString(), {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      receive_id: input.receiveId,
      msg_type: input.msgType,
      content: JSON.stringify(input.content),
    }),
  });

  if (payload.code !== 0) {
    throw new Error(`飞书消息发送失败: ${payload.msg || payload.code}`);
  }

  return {
    messageId: payload.data?.message_id,
    chatId: payload.data?.chat_id,
  };
}
