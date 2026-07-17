import performanceSeed from "@/mock/agent-db/collaboration/creator-performance.json";
import type { BriefPackageSnapshot } from "@/lib/types/collaboration";

const PERFORMANCE_KEY = "nutrigrowth-creator-performance";

export interface CreatorPerformanceMetric {
  label: string;
  value: string;
  target?: string;
  delta?: string;
  status?: "above" | "below" | "neutral";
}

export interface CreatorPerformanceRow {
  title: string;
  views: string;
  completion_rate: string;
  engagement_rate: string;
  conversion_rate: string;
}

export interface CreatorPerformanceSnapshot {
  brief_id: string;
  product_id: string;
  product_name: string;
  kol_name?: string | null;
  platform: string;
  published_at: string;
  metrics: CreatorPerformanceMetric[];
  content_rows: CreatorPerformanceRow[];
  insights: string[];
  next_actions: string[];
}

type PerformanceSeed = Omit<
  CreatorPerformanceSnapshot,
  "brief_id" | "product_id" | "product_name" | "kol_name" | "platform" | "published_at"
>;

function readStore(): Record<string, CreatorPerformanceSnapshot> {
  if (typeof window === "undefined") return {};
  const raw = localStorage.getItem(PERFORMANCE_KEY);
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Record<string, CreatorPerformanceSnapshot>;
  } catch {
    return {};
  }
}

function writeStore(data: Record<string, CreatorPerformanceSnapshot>): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(PERFORMANCE_KEY, JSON.stringify(data));
}

function fallbackFromBrief(brief: BriefPackageSnapshot): PerformanceSeed {
  const b = brief.video_briefing?.benchmark;
  return {
    metrics: [
      {
        label: "播放量",
        value: "—",
        target: "待投放",
        status: "neutral",
      },
      {
        label: "完播率",
        value: "—",
        target: b?.completion_rate ?? "—",
        status: "neutral",
      },
      {
        label: "均播时长",
        value: "—",
        target: b ? `${b.avg_watch_sec}s` : "—",
        status: "neutral",
      },
      {
        label: "互动率",
        value: "—",
        target: b?.like_rate ?? "—",
        status: "neutral",
      },
    ],
    content_rows: [],
    insights: ["成片提交并通过审核后，品牌将回传该产品的投放效果数据"],
    next_actions: ["完成成片提交并等待品牌侧投放数据同步"],
  };
}

/** 品牌侧 / 成片提交后：将产品效果数据同步至达人看板 */
export function publishCreatorPerformance(brief: BriefPackageSnapshot): CreatorPerformanceSnapshot {
  const seed =
    (performanceSeed as Record<string, PerformanceSeed>)[brief.product_id] ??
    fallbackFromBrief(brief);
  const snapshot: CreatorPerformanceSnapshot = {
    brief_id: brief.brief_id,
    product_id: brief.product_id,
    product_name: brief.product_name,
    kol_name: brief.primary_kol_name,
    platform: brief.platform,
    published_at: new Date().toISOString(),
    ...seed,
  };
  const store = readStore();
  store[brief.brief_id] = snapshot;
  writeStore(store);
  return snapshot;
}

export function getCreatorPerformance(briefId: string): CreatorPerformanceSnapshot | null {
  return readStore()[briefId] ?? null;
}

export function hasCreatorPerformance(briefId: string): boolean {
  return !!getCreatorPerformance(briefId);
}
