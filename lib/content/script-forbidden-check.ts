import {
  computeComplianceScore,
  scanAllScenesCompliance,
  scanPlainTextForbiddenTerms,
  type FieldComplianceHit,
} from "@/lib/content/scene-compliance";
import { getVersionsForPlatform, normalizeDouyinScene } from "@/lib/content/utils";
import { stripStandardDisclaimers } from "@/lib/compliance/keyword-matcher";
import type { GeneratedScripts } from "@/lib/types";
import type {
  ContentData,
  ContentDraftState,
  ContentPlatformKey,
  DouyinScriptContent,
  LiveScriptContent,
  ScriptVersion,
  XiaohongshuScriptContent,
} from "@/lib/types/content";
import type { NutritionData } from "@/lib/types/nutrition";
import { flattenScriptsForAudit } from "@/lib/utils";

function isDouyin(content: ScriptVersion["content"]): content is DouyinScriptContent {
  return "scenes" in content;
}

function isXhs(content: ScriptVersion["content"]): content is XiaohongshuScriptContent {
  return "body" in content && !("scenes" in content);
}

function isLive(content: ScriptVersion["content"]): content is LiveScriptContent {
  return "segments" in content;
}

/** 汇总 Brief / 营养助手严禁表述（去重） */
export function resolveScriptForbiddenTerms(sources: {
  briefForbidden?: string[];
  ctxForbidden?: string[];
  nutritionRedlines?: NutritionData["redline_claims"];
}): string[] {
  const set = new Set<string>();
  for (const term of [
    ...(sources.briefForbidden ?? []),
    ...(sources.ctxForbidden ?? []),
    ...(sources.nutritionRedlines?.map((r) => r.text) ?? []),
  ]) {
    const trimmed = term.trim();
    if (trimmed) set.add(trimmed);
  }
  return Array.from(set);
}

export interface ScriptForbiddenCheckResult {
  score: number;
  blocked: boolean;
  hits: FieldComplianceHit[];
}

export function runScriptForbiddenWordCheck(input: {
  contentData: ContentData | null;
  draft: ContentDraftState;
  scripts: GeneratedScripts | null;
  activePlatform: ContentPlatformKey;
  whitelistTerms: string[];
  forbiddenTerms: string[];
}): ScriptForbiddenCheckResult {
  const { contentData, draft, scripts, activePlatform, whitelistTerms, forbiddenTerms } = input;

  if (contentData) {
    const versions = getVersionsForPlatform(contentData, activePlatform);
    const selected =
      versions.find((v) => v.version_id === draft.selected_version_id) ?? versions[0];

    if (selected) {
      if (activePlatform === "douyin" && isDouyin(selected.content)) {
        const scenes = selected.content.scenes.map(normalizeDouyinScene);
        const hits = scanAllScenesCompliance(scenes, whitelistTerms, forbiddenTerms);
        const score = computeComplianceScore(hits);
        return {
          score,
          blocked: hits.some((h) => h.status === "blocked" && !h.confirmed),
          hits,
        };
      }

      if (activePlatform === "xiaohongshu" && isXhs(selected.content)) {
        const blob = [selected.content.title, selected.content.body].filter(Boolean).join("\n");
        const hits = scanPlainTextForbiddenTerms(blob, forbiddenTerms, 1);
        const score = computeComplianceScore(hits);
        return {
          score,
          blocked: hits.some((h) => h.status === "blocked" && !h.confirmed),
          hits,
        };
      }

      if (activePlatform === "live" && isLive(selected.content)) {
        const hits = selected.content.segments.flatMap((seg) =>
          scanPlainTextForbiddenTerms(seg.content, forbiddenTerms, seg.scene_id)
        );
        const score = computeComplianceScore(hits);
        return {
          score,
          blocked: hits.some((h) => h.status === "blocked" && !h.confirmed),
          hits,
        };
      }
    }
  }

  const auditText = stripStandardDisclaimers(flattenScriptsForAudit(scripts ?? undefined));
  const hits = scanPlainTextForbiddenTerms(auditText, forbiddenTerms);
  const score = computeComplianceScore(hits);
  return {
    score,
    blocked: hits.some((h) => h.status === "blocked" && !h.confirmed),
    hits,
  };
}
