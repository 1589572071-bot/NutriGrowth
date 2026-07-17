/** 用户调研 · 运营线下录入（Tier A 一手信号，非 AI 爬取） */

export interface UserResearchRecord {
  research_id: string;
  product_id: string;
  research_date: string;
  city: string;
  channel: string;
  audience_desc: string;
  verbatim_quote: string;
  pain_summary: string;
  scenario: string;
  submitted_by: string;
  status: "pending" | "incorporated";
  source_record_id?: string;
  synced_at?: string;
}

export interface UserResearchFormInput {
  product_id: string;
  research_date?: string;
  city: string;
  channel: string;
  audience_desc: string;
  verbatim_quote: string;
  pain_summary: string;
  scenario: string;
  submitted_by: string;
}
