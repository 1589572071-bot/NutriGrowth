import kolUidRegistryJson from "@/mock/darren/kol-uid-registry.json";
import roiHistoryJson from "@/mock/darren/roi-history-6m.json";
import audienceAuthJson from "@/mock/darren/audience-package-auth.json";
import type {
  AudiencePackageAuth,
  DataAssetStatus,
  DataCoverageReport,
  DarrenProductionMockAssets,
  KolUidRegistry,
  RoiHistory6m,
} from "@/lib/types/darren";

export function loadDarrenProductionMockAssets(): DarrenProductionMockAssets {
  return {
    uidRegistry: (kolUidRegistryJson as { mock_kol_uid_registry: KolUidRegistry })
      .mock_kol_uid_registry,
    roiHistory: (roiHistoryJson as { mock_roi_history_6m: RoiHistory6m }).mock_roi_history_6m,
    audienceAuth: (audienceAuthJson as { mock_audience_package_auth: AudiencePackageAuth })
      .mock_audience_package_auth,
  };
}

export function resolveProductionUid(
  registry: KolUidRegistry,
  mockUid: string,
  mockKolId?: string
): string | undefined {
  const byUid = registry.mappings.find((m) => m.mock_uid === mockUid);
  if (byUid) return byUid.production_uid;
  if (mockKolId) {
    return registry.mappings.find((m) => m.mock_kol_id === mockKolId)?.production_uid;
  }
  return undefined;
}

export function lookupRoi6m(
  roiHistory: RoiHistory6m,
  mockUid: string,
  productionUid?: string
): RoiHistory6m["records"][0] | undefined {
  if (productionUid) {
    const hit = roiHistory.records.find((r) => r.production_uid === productionUid);
    if (hit) return hit;
  }
  return roiHistory.records.find((r) => r.mock_uid === mockUid);
}

/** Mock 已接入三项生产数据时的就绪度报告 */
export function buildMockProductionCoverageReport(
  assets: DarrenProductionMockAssets
): DataCoverageReport {
  const { uidRegistry, roiHistory, audienceAuth } = assets;

  const connected: DataAssetStatus[] = [
    {
      id: "kol_uid_registry",
      label: "达人真实 UID 列表",
      status: "mock_connected",
      mock_record_count: uidRegistry.mappings.length,
      source: uidRegistry.source,
      note: "Mock 映射表 · 生产环境由飞书《达人媒介库》同步",
    },
    {
      id: "roi_history_6m",
      label: "近 6 个月真实 ROI 数据",
      status: "mock_connected",
      mock_record_count: roiHistory.records.length,
      source: roiHistory.source,
      note: `Mock 区间 ${roiHistory.period_start} ~ ${roiHistory.period_end}`,
    },
    {
      id: "audience_package_auth",
      label: "品牌人群包 API 授权",
      status: "mock_connected",
      mock_record_count: audienceAuth.packages.length,
      source: audienceAuth.source,
      note: audienceAuth.packages.map((p) => p.provider).join(" + "),
    },
  ];

  return {
    mock_data_used: true,
    missing_real_data_fields: [
      "生产环境 UID 映射（当前为 Mock）",
      "生产环境 ROI 回传（当前为 Mock）",
      "生产环境人群包 Token（当前为 Mock）",
    ],
    connected_mock_assets: connected,
    // Mock 三项齐全 ≈ 82%，生产替换后目标 ≥ 95%
    data_readiness_score: 0.82,
  };
}

export function enrichPersonaFromAudienceAuth(
  baselineOverlap: number,
  audienceAuth: AudiencePackageAuth
): number {
  const pkg = audienceAuth.packages[0];
  if (!pkg) return baselineOverlap;
  return Math.min(1, (baselineOverlap + pkg.overlap_with_baseline) / 2);
}
