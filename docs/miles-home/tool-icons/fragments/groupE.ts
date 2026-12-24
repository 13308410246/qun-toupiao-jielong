// 学习鸭分类工具图标（E 组）
// 每个工具一个专属 emoji 图形符号，置于马卡龙渐变圆角瓷砖上；
// glyph 均为单码点 emoji（无 ZWJ 组合 / 肤色修饰 / 变体选择符），
// tone 取自 butter / sky / mint / blush / lilac / peach，相邻工具不同色。
export const GROUP_E_ICONS = {
  E01: { glyph: '🧮', tone: 'sky', label: '算盘口算' },
  E03: { glyph: '🧠', tone: 'mint', label: '大脑记忆' },
  E05: { glyph: '📝', tone: 'peach', label: '描红练字' },
  E09: { glyph: '🔤', tone: 'butter', label: '字母单词' },
  E06: { glyph: '🍅', tone: 'sky', label: '番茄专注' },
  E07: { glyph: '🗂️', tone: 'lilac', label: '备考计划夹' },
  E10: { glyph: '📜', tone: 'mint', label: '公考卷轴' },
  E11: { glyph: '🏫', tone: 'blush', label: '校园考编' },
  E12: { glyph: '🎓', tone: 'butter', label: '学位考研' },
  E13: { glyph: '🚗', tone: 'sky', label: '小车驾照' },
  E14: { glyph: '🧸', tone: 'lilac', label: '小熊沟通' },
  E15: { glyph: '🌱', tone: 'peach', label: '幼苗成长' },
  E16: { glyph: '💰', tone: 'mint', label: '钱袋守财' },
  E17: { glyph: '🎧', tone: 'peach', label: '耳机家长听写' },
  E18: { glyph: '📖', tone: 'lilac', label: '打开的词典' },
} as const;
