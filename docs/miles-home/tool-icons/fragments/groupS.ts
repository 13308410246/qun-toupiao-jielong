// 一起玩鸭分类工具图标（S 组）
// 每个工具一个专属 emoji 图形符号，置于马卡龙渐变圆角瓷砖上；
// glyph 均为单码点 emoji（无 ZWJ 组合 / 肤色修饰 / 变体选择符），
// tone 取自 butter / sky / mint / blush / lilac / peach，相邻工具不同色。
export const GROUP_S_ICONS = {
  S01: { glyph: '🗳️', tone: 'sky', label: '投票箱约时间' },
  S02: { glyph: '🪙', tone: 'butter', label: '硬币分账' },
  S03: { glyph: '🍜', tone: 'peach', label: '面碗选餐' },
  S04: { glyph: '🎡', tone: 'lilac', label: '随机转盘' },
  S05: { glyph: '🔢', tone: 'mint', label: '顺序号码' },
  S06: { glyph: '🤫', tone: 'blush', label: '悄悄话真心话' },
  S07: { glyph: '🙋', tone: 'butter', label: '举手报名接龙' },
} as const;
