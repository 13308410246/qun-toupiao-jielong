// 工具注册表：主页与分类页共用单一数据源，入口/分类/计数从这里派生，避免两处漂移。
const TOOLS = [
  { id: 'vote', name: '群投票', category: '一起玩鸭', purpose: '聚餐吃什么、时间定哪天', glyph: '🗳️', tone: 'sky', url: '/pages/create-vote/index', kw: '投票 约饭 时间' },
  { id: 'signup', name: '报名接龙', category: '一起玩鸭', purpose: '活动报名、名单统计', glyph: '🙋', tone: 'butter', url: '/pages/create-signup/index', kw: '报名 接龙 名单' },
  { id: 'draw', name: '随机抽奖', category: '一起玩鸭', purpose: '后端随机开奖、结果可复核', glyph: '🎁', tone: 'peach', url: '/pages/create-draw/index', kw: '抽奖 开奖 礼物' },
  { id: 'wheel', name: '决定转盘', category: '一起玩鸭', purpose: '选不出来、转一下', glyph: '🎡', tone: 'lilac', url: '/pages/wheel/index', kw: '转盘 决定 随机' },
  { id: 'truth', name: '真心话大冒险', category: '一起玩鸭', purpose: '群聚会抽一题', glyph: '🤫', tone: 'blush', url: '/pages/truth-dare/index', kw: '真心话 大冒险 聚会' },
  { id: 'ledger', name: 'AA记账', category: '生活鸭', purpose: '记账分摊、自动结算', glyph: '🪙', tone: 'butter', url: '/pages/create-ledger/index', kw: 'AA 分账 记账 结算' },
  { id: 'freetime', name: '空闲对照', category: '生活鸭', purpose: '勾空闲时段、找最佳时间', glyph: '📅', tone: 'lilac', url: '/pages/create-freetime/index', kw: '空闲 时间 日历' },
  { id: 'grouping', name: '随机分组', category: '生活鸭', purpose: '名单打乱、公平分队', glyph: '👥', tone: 'sky', url: '/pages/create-grouping/index', kw: '分组 分队 名单' },
  { id: 'form', name: '收集表', category: '记录鸭', purpose: '收集尺码信息、汇总导出', glyph: '🗂️', tone: 'lilac', url: '/pages/create-form/index', kw: '收集 表格 汇总' },
  { id: 'checkin', name: '群打卡', category: '记录鸭', purpose: '每日打卡、连续天数', glyph: '✅', tone: 'mint', url: '/pages/create-checkin/index', kw: '打卡 连续' },
  { id: 'checklist', name: '共享清单', category: '记录鸭', purpose: '购物待办、共同勾选', glyph: '📋', tone: 'sky', url: '/pages/create-checklist/index', kw: '清单 待办 购物' },
  { id: 'utility', name: '电费水费', category: '生活鸭', purpose: '阶梯电价、水费计算', glyph: '💡', tone: 'butter', url: '/pages/utility-bill/index', kw: '电费 水费 阶梯' },
  { id: 'size', name: '尺码对照', category: '生活鸭', purpose: '鞋码衣服国际码', glyph: '👟', tone: 'sky', url: '/pages/size-chart/index', kw: '尺码 鞋码 衣服' },
  { id: 'pickup', name: '接人灯牌', category: '生活鸭', purpose: '大字全屏举牌', glyph: '🪧', tone: 'peach', url: '/pages/pickup-sign/index', kw: '灯牌 接人 举牌' },
  { id: 'anniversary', name: '纪念日', category: '记录鸭', purpose: '倒计时、已过天数', glyph: '🎂', tone: 'blush', url: '/pages/anniversary/index', kw: '纪念日 生日 倒计时' },
  { id: 'focus', name: '专注计时', category: '学习鸭', purpose: '番茄钟专注', glyph: '🍅', tone: 'mint', url: '/pages/focus-timer/index', kw: '专注 番茄 计时' },
  { id: 'math', name: '口算练习', category: '学习鸭', purpose: '出题判分计分', glyph: '🧮', tone: 'lilac', url: '/pages/math-practice/index', kw: '口算 数学 练习' },
  { id: 'eat', name: '吃什么', category: '一起玩鸭', purpose: '选不出来、鸭鸭拍板', glyph: '🍜', tone: 'peach', url: '/pages/eat-what/index', kw: '吃什么 吃饭 外卖 选菜' },
  { id: 'order', name: '随机顺序', category: '一起玩鸭', purpose: '名单打乱、公平排序', glyph: '🔀', tone: 'sky', url: '/pages/random-order/index', kw: '随机 顺序 排序 名单 打乱' },
  { id: 'unit', name: '单位换算', category: '生活鸭', purpose: '斤亩里英尺一键换', glyph: '📐', tone: 'mint', url: '/pages/unit-convert/index', kw: '单位 换算 斤 亩 长度 重量' },
  { id: 'kinship', name: '亲戚称呼', category: '生活鸭', purpose: '走亲戚不叫错人', glyph: '👪', tone: 'blush', url: '/pages/kinship/index', kw: '亲戚 称呼 辈分 过年' },
  { id: 'mortgage', name: '房贷月供', category: '办事鸭', purpose: '等额本息本金算清', glyph: '🏠', tone: 'butter', url: '/pages/mortgage/index', kw: '房贷 月供 贷款 利率' },
  { id: 'salary', name: '工资个税', category: '办事鸭', purpose: '到手工资一键算', glyph: '💰', tone: 'lilac', url: '/pages/salary-tax/index', kw: '工资 个税 到手 五险一金' },
  { id: 'date', name: '约会灵感', category: '爱你鸭', purpose: '今天去哪玩抽一个', glyph: '💡', tone: 'blush', url: '/pages/date-ideas/index', kw: '约会 灵感 去哪玩 情侣' },
  { id: 'emoji', name: '文字表情包', category: '创作鸭', purpose: '打字做图、发到群里', glyph: '😂', tone: 'butter', url: '/pages/text-emoji/index', kw: '表情包 做图 文字' },
  { id: 'sticker', name: '贴纸边框', category: '创作鸭', purpose: '给照片加个好看的框', glyph: '🖼️', tone: 'blush', url: '/pages/sticker-frame/index', kw: '边框 贴纸 照片 相框 图片' },
  { id: 'newyear', name: '新年祝福图', category: '创作鸭', purpose: '一键做祝福图发群里', glyph: '🧧', tone: 'peach', url: '/pages/newyear-card/index', kw: '新年 祝福 贺卡 过年 红包' },
  { id: 'rotate', name: '图片旋转裁剪', category: '创作鸭', purpose: '转正照片、按比例裁', glyph: '✂️', tone: 'sky', url: '/pages/rotate-crop/index', kw: '旋转 裁剪 图片 照片 比例' },
  { id: 'compress', name: '图片压缩', category: '创作鸭', purpose: '本地压缩不上传', glyph: '🗜️', tone: 'sky', url: '/pages/image-compress/index', kw: '压缩 图片 变小' },
  { id: 'stitch', name: '长图拼接', category: '创作鸭', purpose: '多张拼成长图', glyph: '🧵', tone: 'mint', url: '/pages/image-stitch/index', kw: '长图 拼接 合并图片' },
  { id: 'grid', name: '九宫格切图', category: '创作鸭', purpose: '切九张发朋友圈', glyph: '🔳', tone: 'lilac', url: '/pages/image-grid/index', kw: '九宫格 切图 朋友圈' },
  { id: 'love-anni', name: '恋爱纪念日', category: '爱你鸭', purpose: '在一起天数、百天周年倒计时', glyph: '💕', tone: 'blush', url: '/pages/love-anniversary/index', kw: '恋爱 纪念日 在一起 百天 周年 情侣' },
  { id: 'couple-quiz', name: '情侣默契小测', category: '爱你鸭', purpose: '双人轮流答题测默契', glyph: '💘', tone: 'peach', url: '/pages/couple-quiz/index', kw: '情侣 默契 小测 答题 双人' },
];
const CATEGORIES = [
  { key: 'play', name: '一起玩鸭', desc: '投票、接龙、吃什么、随机顺序', image: '/assets/home/category-play.webp', tone: 0 },
  { key: 'love', name: '爱你鸭', desc: '纪念日、默契小测，两个人的小事', image: '/assets/home/category-love.webp', tone: 3 },
  { key: 'office', name: '办事鸭', desc: '房贷、工资个税、日常办事', image: '/assets/home/category-office.webp', tone: 1 },
  { key: 'create', name: '创作鸭', desc: '表情包、压缩、长图、九宫格、祝福图', image: '/assets/home/category-create.webp', tone: 2 },
  { key: 'record', name: '记录鸭', desc: '收集、打卡、清单、纪念日', image: '/assets/home/category-record.webp', tone: 1 },
  { key: 'life', name: '生活鸭', desc: '分账、空闲、单位换算、亲戚称呼', image: '/assets/home/category-life.webp', tone: 0 },
  { key: 'study', name: '学习鸭', desc: '练习、记忆、专注', image: '/assets/home/category-study.webp', tone: 2 },
  { key: 'mine', name: '我的鸭', desc: '收藏与个人小工具', image: '/assets/home/category-mine.webp', tone: 3 }
];
function toolsOf(categoryName) { return TOOLS.filter((t) => t.category === categoryName); }
function categoryByKey(key) { return CATEGORIES.find((c) => c.key === key) || null; }
function recordRecent(id) {
  let ids = [];
  try { ids = wx.getStorageSync('recentTools') || []; } catch (e) {}
  ids = [id].concat(ids.filter((x) => x !== id)).slice(0, 8);
  try { wx.setStorageSync('recentTools', ids); } catch (e) {}
}
module.exports = { TOOLS, CATEGORIES, toolsOf, categoryByKey, recordRecent };
