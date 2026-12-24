/**
 * 专属工具图标注册表：每个工具一个独一无二的图形符号 + 马卡龙色调。
 *
 * 设计规范（小黄鸭软萌高级风）：
 * - glyph 为单码点 emoji，语义贴合功能；全表不重复（见 tool-icons.test.ts）。
 * - 禁止 ⭐☆（收藏星专用）与 🦆（吉祥物专用），禁止 ZWJ/肤色组合（真机渲染差异）。
 * - tone 为瓷砖底色，六色马卡龙轮换，相邻工具不同色。
 * - 分分类片段在 fragments/ 下维护（一起玩/爱你/测一测/创作/记录/生活/学习），
 *   首页与我的类在下方补齐；新工具必须先在此登记图标才能上入口。
 */
import { GROUP_C_ICONS } from './fragments/groupC';
import { GROUP_D_ICONS } from './fragments/groupD';
import { GROUP_E_ICONS } from './fragments/groupE';
import { GROUP_L_ICONS } from './fragments/groupL';
import { GROUP_R_ICONS } from './fragments/groupR';
import { GROUP_S_ICONS } from './fragments/groupS';
import { GROUP_T_ICONS } from './fragments/groupT';

export type ToolIconTone = 'butter' | 'sky' | 'mint' | 'blush' | 'lilac' | 'peach';

export interface ToolIconSpec {
  /** 专属图形符号，全表唯一。 */
  readonly glyph: string;
  /** 瓷砖马卡龙底色。 */
  readonly tone: ToolIconTone;
  /** 图形含义简述（无障碍与维护用）。 */
  readonly label: string;
}

/** 首页导航与「我的」类：不在七分类片段内，协调者统一登记。 */
const HOME_AND_MINE_ICONS = {
  H01: { glyph: '🏠', tone: 'butter', label: '小屋首页' },
  H02: { glyph: '🔍', tone: 'sky', label: '放大镜搜索' },
  M01: { glyph: '🧺', tone: 'peach', label: '收藏篮子' },
  M02: { glyph: '🛡️', tone: 'mint', label: '隐私盾牌' },
} as const satisfies Record<string, ToolIconSpec>;

export const TOOL_ICONS: Readonly<Record<string, ToolIconSpec>> = {
  ...HOME_AND_MINE_ICONS,
  ...GROUP_S_ICONS,
  ...GROUP_L_ICONS,
  ...GROUP_T_ICONS,
  ...GROUP_C_ICONS,
  ...GROUP_R_ICONS,
  ...GROUP_D_ICONS,
  ...GROUP_E_ICONS,
};

/** 未登记工具的兜底（理论上不应出现，测试保证全覆盖）。 */
export const FALLBACK_TOOL_ICON: ToolIconSpec = { glyph: '🧰', tone: 'butter', label: '工具箱' };

export function toolIcon(toolId: string): ToolIconSpec {
  return TOOL_ICONS[toolId] ?? FALLBACK_TOOL_ICON;
}
