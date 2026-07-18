import type { DouyinScene } from "@/lib/types/content";

export type ComplianceHitStatus = "whitelist" | "replaced" | "blocked" | "warning";
export type SceneComplianceLevel = "safe" | "warning" | "blocked";

export interface FieldComplianceHit {
  id: string;
  scene_id: number;
  field: "narrative" | "dialogue" | "on_screen_text";
  term: string;
  status: ComplianceHitStatus;
  severity?: "P0" | "P1" | "P2";
  message?: string;
  suggestion?: string;
  source?: string;
  replacement?: { from: string; to: string };
  confirmed?: boolean;
}

const REPLACED_TERMS: Array<{ from: string; to: string; note: string }> = [
  { from: "疯狂长高", to: "为骨骼发育提供强劲动力", note: "原词「疯狂长高」已替换" },
];

const NARRATIVE_SENSITIVE = ["治疗", "治愈", "根治", "预防", "康复"];
const ABSOLUTE_TERMS = ["最好", "第一", "唯一", "国家级", "最高级", "100%"];

const FIX_SUGGESTIONS: Record<string, string> = {
  根治: "改善",
  治疗: "调理",
  治愈: "帮助",
  预防: "支持",
  最好: "优选",
  第一: "优选",
};

export function getSceneComplianceLevel(hits: FieldComplianceHit[]): SceneComplianceLevel {
  if (hits.some((h) => h.status === "blocked" && !h.confirmed)) return "blocked";
  if (hits.some((h) => h.status === "replaced" || h.status === "warning")) return "warning";
  return "safe";
}

export function sceneComplianceLabel(level: SceneComplianceLevel): string {
  if (level === "blocked") return "需修改";
  if (level === "warning") return "含平替词";
  return "安全";
}

function findTermHits(
  text: string,
  terms: string[],
  sceneId: number,
  field: FieldComplianceHit["field"],
  status: ComplianceHitStatus,
  severity: FieldComplianceHit["severity"],
  buildMessage: (term: string) => string
): FieldComplianceHit[] {
  const hits: FieldComplianceHit[] = [];
  for (const term of terms) {
    if (text.includes(term)) {
      hits.push({
        id: `${sceneId}-${field}-${term}`,
        scene_id: sceneId,
        field,
        term,
        status,
        severity,
        message: buildMessage(term),
        suggestion: FIX_SUGGESTIONS[term],
      });
    }
  }
  return hits;
}

function scanTextForForbiddenTerms(
  text: string,
  sceneId: number,
  field: FieldComplianceHit["field"],
  forbiddenTerms: string[]
): FieldComplianceHit[] {
  const hits: FieldComplianceHit[] = [];
  for (const term of forbiddenTerms) {
    const trimmed = term.trim();
    if (!trimmed || !text.includes(trimmed)) continue;
    hits.push({
      id: `${sceneId}-${field}-forbidden-${trimmed}`,
      scene_id: sceneId,
      field,
      term: trimmed,
      status: "blocked",
      severity: "P0",
      message: `🔴 严禁词：「${trimmed}」`,
      suggestion: "删除或改为备案允许表述",
      source: "营养助手 · 严禁表述",
    });
  }
  return hits;
}

export function scanSceneCompliance(
  scene: DouyinScene,
  whitelistTerms: string[] = [],
  forbiddenTerms: string[] = []
): FieldComplianceHit[] {
  const hits: FieldComplianceHit[] = [];
  const id = scene.scene_id;

  for (const w of whitelistTerms) {
    if (w && scene.dialogue?.includes(w)) {
      hits.push({
        id: `${id}-dialogue-wl-${w}`,
        scene_id: id,
        field: "dialogue",
        term: w,
        status: "whitelist",
        severity: "P2",
        message: `✅ 白名单：「${w}」`,
        source: `Agent 2 · ${w}`,
      });
    }
  }

  for (const r of REPLACED_TERMS) {
    if (scene.dialogue?.includes(r.to)) {
      hits.push({
        id: `${id}-dialogue-rep-${r.from}`,
        scene_id: id,
        field: "dialogue",
        term: r.to,
        status: "replaced",
        severity: "P1",
        message: `🟡 已平替：${r.note}`,
        replacement: { from: r.from, to: r.to },
      });
    }
  }

  hits.push(
    ...findTermHits(
      scene.dialogue ?? "",
      NARRATIVE_SENSITIVE,
      id,
      "dialogue",
      "blocked",
      "P0",
      (term) => `🔴 P0：「${term}」涉及疾病治疗功效`
    )
  );

  hits.push(
    ...findTermHits(
      scene.narrative ?? "",
      NARRATIVE_SENSITIVE,
      id,
      "narrative",
      "blocked",
      "P0",
      (term) => `叙事含敏感词「${term}」，建议修改`
    )
  );

  hits.push(
    ...findTermHits(
      scene.on_screen_text ?? "",
      ABSOLUTE_TERMS,
      id,
      "on_screen_text",
      "warning",
      "P1",
      (term) => `🟡 花字绝对化用语「${term}」`
    )
  );

  hits.push(
    ...scanTextForForbiddenTerms(scene.dialogue ?? "", id, "dialogue", forbiddenTerms),
    ...scanTextForForbiddenTerms(scene.narrative ?? "", id, "narrative", forbiddenTerms),
    ...scanTextForForbiddenTerms(scene.on_screen_text ?? "", id, "on_screen_text", forbiddenTerms)
  );

  return hits;
}

export function scanAllScenesCompliance(
  scenes: DouyinScene[],
  whitelistTerms: string[] = [],
  forbiddenTerms: string[] = []
): FieldComplianceHit[] {
  return scenes.flatMap((s) => scanSceneCompliance(s, whitelistTerms, forbiddenTerms));
}

export function scanPlainTextForbiddenTerms(
  text: string,
  forbiddenTerms: string[],
  sceneId = 0
): FieldComplianceHit[] {
  return scanTextForForbiddenTerms(text, sceneId, "dialogue", forbiddenTerms);
}

export function computeComplianceScore(hits: FieldComplianceHit[]): number {
  let score = 100;
  for (const h of hits) {
    if (h.confirmed) continue;
    if (h.status === "blocked") score -= 15;
    else if (h.status === "warning" || h.status === "replaced") score -= 5;
  }
  return Math.max(0, Math.min(100, score));
}

export type HighlightSegment = { text: string; hit?: FieldComplianceHit };

export function splitHighlightedText(
  text: string,
  hits: FieldComplianceHit[],
  field: FieldComplianceHit["field"]
): HighlightSegment[] {
  const fieldHits = hits.filter((h) => h.field === field && text.includes(h.term));
  if (!fieldHits.length) return [{ text }];

  const segments: HighlightSegment[] = [];
  let cursor = 0;
  const sorted = [...fieldHits].sort((a, b) => text.indexOf(a.term) - text.indexOf(b.term));

  for (const hit of sorted) {
    const idx = text.indexOf(hit.term, cursor);
    if (idx < 0) continue;
    if (idx > cursor) segments.push({ text: text.slice(cursor, idx) });
    segments.push({ text: hit.term, hit });
    cursor = idx + hit.term.length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) });
  return segments.length ? segments : [{ text }];
}

export function hitHighlightClass(hit: FieldComplianceHit): string {
  if (hit.status === "whitelist") return "bg-emerald-100 text-emerald-900";
  if (hit.status === "replaced") return "bg-amber-100 text-amber-900 underline decoration-amber-400";
  if (hit.status === "blocked") return "bg-red-100 text-red-900 underline decoration-red-500";
  return "bg-amber-50 text-amber-900 underline decoration-wavy decoration-amber-400";
}

export function applyComplianceFix(
  text: string,
  hit: FieldComplianceHit
): string {
  if (!hit.suggestion) return text.replace(hit.term, "");
  return text.replace(hit.term, hit.suggestion);
}
