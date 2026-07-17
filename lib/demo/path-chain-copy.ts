/** Demo 三 Path 闭环统一话术（Path 1 顶栏 / Path 3 头部 / 联动回写区块共用） */

export const DEMO_SKU_NAME = "诺特兰德钙铁锌直饮包";

export const PATH_LABELS = {
  path1: "Path 1 · 内部协同",
  path2: "Path 2 · 达人创作台",
  path3: "Path 3 · 效果复盘",
} as const;

/** 首页四宫格 · 知识库入口标签 */
export const LIBRARY_LABEL = "基建 · 知识库";

/** 首页 Hero 副标题 */
export const HOME_HERO_SUBTITLE =
  "三 Path 闭环 Demo · 内部协同 → 达人创作 → 效果复盘 → 回写下轮";

/** Path 1 顶栏：本 Path 内步骤 */
export const PATH1_INTERNAL_STEPS =
  "选品 → 洞察 → 营养 → 达人初选 → 交付审核（Brief 同步 Path 2）";

/** 首页四宫格 · 知识库入口链路 */
export const LIBRARY_ENTRY_CHAIN = "产品合规词库 · 宣称边界 · 素材归档维护";

/** 首页三 Path 入口卡片 · 各 Path 链路 */
export const PATH_ENTRY_CHAINS = {
  path1: PATH1_INTERNAL_STEPS,
  path2: "Brief 收件 → 创作剧本 → 成片对照 → 提交 Path 1 审核",
  path3: "同 SKU 投放数据 → 复盘归因 → 建议回写 Path 1 下轮",
} as const;

/** 全链路六步（Path 3 步骤条） */
export const FULL_LOOP_STEPS = [
  { id: 1, label: "Path 1 选品", short: "选品" },
  { id: 2, label: "Path 1 生产", short: "生产" },
  { id: 3, label: "Path 2 创作", short: "创作" },
  { id: 4, label: "Path 1 审核", short: "审核" },
  { id: 5, label: "Path 3 复盘", short: "复盘" },
  { id: 6, label: "回写 Path 1", short: "回写" },
] as const;

export const FULL_LOOP_ONE_LINER =
  "Path 1 内部协同生产 Brief → Path 2 达人创作提交 → Path 1 交付审核 → Path 3 复盘归因 → 建议回写 Path 1 下轮洞察 / 达人权重 / 剧本模板。";

export const PATH3_HEADER_LINES = [
  `本页读取与 Path 1 相同 SKU 的 Q2 ${DEMO_SKU_NAME} 达人种草投放 Mock。`,
  "若 Path 1 已选品，将自动对齐当前产品。",
  "运行复盘 Agent 后，联动建议可回写 Path 1 下轮工作流（Mock 演示闭环）。",
] as const;

export const CROSS_LINK_WRITEBACK_CARDS = [
  {
    target: "insight" as const,
    title: "用户洞察",
    desc: "下轮洞察种子 / 人群与钩子权重",
  },
  {
    target: "darren" as const,
    title: "达人匹配",
    desc: "初选权重与匹配规则调整",
  },
  {
    target: "content" as const,
    title: "剧本生成",
    desc: "模板偏好与 hook 结构（full 模式）",
  },
] as const;
