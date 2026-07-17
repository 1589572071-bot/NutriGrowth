"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { FormField, Modal, inputClass, textareaClass } from "@/components/library/shared";
import type { Product } from "@/lib/types";
import type { UserResearchFormInput, UserResearchRecord } from "@/lib/types/user-research";

const CHANNEL_OPTIONS = [
  "线下宝妈见面会",
  "经销商门店走访",
  "用户深访（电话）",
  "健身房用户访谈",
  "幼儿园/社群活动",
  "其他线下调研",
];

const emptyForm = (): UserResearchFormInput => ({
  product_id: "ntl-calcium-iron-zinc",
  research_date: new Date().toISOString().slice(0, 10),
  city: "",
  channel: CHANNEL_OPTIONS[0],
  audience_desc: "",
  verbatim_quote: "",
  pain_summary: "",
  scenario: "",
  submitted_by: "",
});

export function UserResearchTab({
  searchQuery,
  onRegisterCreate,
}: {
  searchQuery: string;
  onRegisterCreate?: (fn: (() => void) | null) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [records, setRecords] = useState<UserResearchRecord[]>([]);
  const [source, setSource] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [filterProduct, setFilterProduct] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<UserResearchFormInput>(emptyForm());
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const loadRecords = useCallback(async () => {
    setLoading(true);
    try {
      const qs = filterProduct ? `?product_id=${encodeURIComponent(filterProduct)}` : "";
      const res = await fetch(`/api/feishu/user-research${qs}`);
      const data = await res.json();
      setRecords(data.records ?? []);
      setSource(data.source ?? "");
    } finally {
      setLoading(false);
    }
  }, [filterProduct]);

  useEffect(() => {
    fetch("/api/catalog/products")
      .then((r) => r.json())
      .then((d: { products: Product[] }) => setProducts(d.products ?? []))
      .catch(() => setProducts([]));
  }, []);

  useEffect(() => {
    void loadRecords();
  }, [loadRecords]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) =>
        r.product_id.toLowerCase().includes(q) ||
        r.verbatim_quote.toLowerCase().includes(q) ||
        r.pain_summary.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.submitted_by.toLowerCase().includes(q)
    );
  }, [records, searchQuery]);

  const openCreate = useCallback(() => {
    setForm({
      ...emptyForm(),
      product_id: filterProduct || products[0]?.product_id || "",
    });
    setModalOpen(true);
  }, [filterProduct, products]);

  useEffect(() => {
    onRegisterCreate?.(openCreate);
    return () => onRegisterCreate?.(null);
  }, [onRegisterCreate, openCreate]);

  const handleSubmit = async () => {
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/feishu/user-research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "提交失败");
        return;
      }
      setMessage(data.message ?? "提交成功");
      setModalOpen(false);
      setForm(emptyForm());
      await loadRecords();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "提交失败");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
        <p className="font-medium">Tier A · 一手用户调研（人工录入）</p>
        <p className="mt-1 text-amber-900/90">
          线下拜访、深访、门店走访得到的原话与痛点。数据写入飞书「用户调研」表，Agent 1
          生成洞察时会优先引用；<strong>不会</strong>从社媒/工单/达人评论自动抓取。
        </p>
        <p className="mt-1 text-[11px] text-amber-800">
          也可在飞书 Base 直接用表单收集 · 数据源：{source || "—"}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs text-slate-600">
          按产品筛选
          <select
            value={filterProduct}
            onChange={(e) => setFilterProduct(e.target.value)}
            className="ml-2 rounded-md border border-slate-200 px-2 py-1 text-xs"
          >
            <option value="">全部</option>
            {products.map((p) => (
              <option key={p.product_id} value={p.product_id}>
                {p.product_name}
              </option>
            ))}
          </select>
        </label>
        <span className="text-xs text-slate-400">{filtered.length} 条</span>
      </div>

      {message && (
        <p className="rounded-md border border-brand-200 bg-brand-50 px-3 py-2 text-xs text-brand-900">
          {message}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">加载中…</p>
      ) : filtered.length === 0 ? (
        <p className="text-sm text-slate-500">暂无调研记录，点击「录入用户调研」或使用飞书表单。</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="min-w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">产品</th>
                <th className="px-3 py-2 font-medium">日期 / 城市</th>
                <th className="px-3 py-2 font-medium">渠道</th>
                <th className="px-3 py-2 font-medium">原话摘录</th>
                <th className="px-3 py-2 font-medium">痛点</th>
                <th className="px-3 py-2 font-medium">录入人</th>
                <th className="px-3 py-2 font-medium">状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.research_id} className="text-slate-800">
                  <td className="px-3 py-2 align-top">
                    <span className="font-mono text-[10px] text-slate-500">{r.product_id}</span>
                  </td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">
                    {r.research_date}
                    <br />
                    {r.city}
                  </td>
                  <td className="px-3 py-2 align-top">{r.channel}</td>
                  <td className="max-w-xs px-3 py-2 align-top">「{r.verbatim_quote}」</td>
                  <td className="max-w-xs px-3 py-2 align-top">{r.pain_summary}</td>
                  <td className="px-3 py-2 align-top whitespace-nowrap">{r.submitted_by}</td>
                  <td className="px-3 py-2 align-top">
                    <span
                      className={
                        r.status === "incorporated"
                          ? "rounded bg-emerald-100 px-1.5 py-0.5 text-emerald-800"
                          : "rounded bg-slate-100 px-1.5 py-0.5 text-slate-600"
                      }
                    >
                      {r.status === "incorporated" ? "已纳入" : "待处理"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Modal open={modalOpen} title="录入用户调研（线下一手数据）" onClose={() => setModalOpen(false)}>
        <div className="space-y-3">
          <FormField label="关联产品 *">
            <select
              value={form.product_id}
              onChange={(e) => setForm({ ...form, product_id: e.target.value })}
              className={inputClass}
            >
              {products.map((p) => (
                <option key={p.product_id} value={p.product_id}>
                  {p.product_name}（{p.sku_code}）
                </option>
              ))}
            </select>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="调研日期">
              <input
                type="date"
                value={form.research_date}
                onChange={(e) => setForm({ ...form, research_date: e.target.value })}
                className={inputClass}
              />
            </FormField>
            <FormField label="城市">
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                placeholder="如：上海"
                className={inputClass}
              />
            </FormField>
          </div>
          <FormField label="调研渠道">
            <select
              value={form.channel}
              onChange={(e) => setForm({ ...form, channel: e.target.value })}
              className={inputClass}
            >
              {CHANNEL_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="人群描述">
            <input
              value={form.audience_desc}
              onChange={(e) => setForm({ ...form, audience_desc: e.target.value })}
              placeholder="如：3-6岁孩子家长，成分党"
              className={inputClass}
            />
          </FormField>
          <FormField label="用户原话摘录 *">
            <textarea
              rows={3}
              value={form.verbatim_quote}
              onChange={(e) => setForm({ ...form, verbatim_quote: e.target.value })}
              placeholder="尽量保留用户原话，不要改写"
              className={textareaClass}
            />
          </FormField>
          <FormField label="痛点摘要">
            <input
              value={form.pain_summary}
              onChange={(e) => setForm({ ...form, pain_summary: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField label="使用场景">
            <input
              value={form.scenario}
              onChange={(e) => setForm({ ...form, scenario: e.target.value })}
              className={inputClass}
            />
          </FormField>
          <FormField label="录入人 *">
            <input
              value={form.submitted_by}
              onChange={(e) => setForm({ ...form, submitted_by: e.target.value })}
              placeholder="姓名 / 角色"
              className={inputClass}
            />
          </FormField>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-200 px-3 py-1.5 text-sm text-slate-600"
            >
              取消
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleSubmit()}
              className="rounded-md bg-brand-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-50"
            >
              {submitting ? "提交中…" : "提交到飞书"}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
