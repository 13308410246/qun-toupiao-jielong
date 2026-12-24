const api = require('../../utils/api');
// 复刻 Miles「有点用鸭」主页：hero → 搜索 → 四主动作 → 动态位 → 最近使用 → 分类手风琴 → 查看全部工具
// 图标 glyph/tone 取自他的 tool-icons 注册表（S01 投票箱、S07 举手接龙、S02 硬币分账、S04 转盘、S06 真心话、R03 清单、R04 打卡、D10 空闲、C08 表情包）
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
  { id: 'emoji', name: '文字表情包', category: '创作鸭', purpose: '打字做图、发到群里', glyph: '😂', tone: 'butter', url: '/pages/text-emoji/index', kw: '表情包 做图 文字' },
  { id: 'sticker', name: '贴纸边框', category: '创作鸭', purpose: '给照片加个好看的框', glyph: '🖼️', tone: 'blush', url: '/pages/sticker-frame/index', kw: '边框 贴纸 照片 相框 图片' },
  { id: 'newyear', name: '新年祝福图', category: '创作鸭', purpose: '一键做祝福图发群里', glyph: '🧧', tone: 'peach', url: '/pages/newyear-card/index', kw: '新年 祝福 贺卡 过年 红包' },
  { id: 'rotate', name: '图片旋转裁剪', category: '创作鸭', purpose: '转正照片、按比例裁', glyph: '✂️', tone: 'sky', url: '/pages/rotate-crop/index', kw: '旋转 裁剪 图片 照片 比例' },
  { id: 'compress', name: '图片压缩', category: '创作鸭', purpose: '本地压缩不上传', glyph: '🗜️', tone: 'sky', url: '/pages/image-compress/index', kw: '压缩 图片 变小' },
  { id: 'stitch', name: '长图拼接', category: '创作鸭', purpose: '多张拼成长图', glyph: '🧵', tone: 'mint', url: '/pages/image-stitch/index', kw: '长图 拼接 合并图片' },
  { id: 'grid', name: '九宫格切图', category: '创作鸭', purpose: '切九张发朋友圈', glyph: '🔳', tone: 'lilac', url: '/pages/image-grid/index', kw: '九宫格 切图 朋友圈' },
];
const CATEGORIES = [
  { name: '一起玩鸭', desc: '投票、接龙、吃什么、随机顺序', image: '/assets/home/category-play.webp', tone: 0 },
  { name: '爱你鸭', desc: '两个人的小事，慢慢来', image: '/assets/home/category-love.webp', tone: 3 },
  { name: '办事鸭', desc: '房贷、工资个税、日常办事', image: '/assets/home/category-office.webp', tone: 1 },
  { name: '创作鸭', desc: '表情包、压缩、长图、九宫格、祝福图', image: '/assets/home/category-create.webp', tone: 2 },
  { name: '记录鸭', desc: '收集、打卡、清单、纪念日', image: '/assets/home/category-record.webp', tone: 1 },
  { name: '生活鸭', desc: '分账、空闲、单位换算、亲戚称呼', image: '/assets/home/category-life.webp', tone: 0 },
  { name: '学习鸭', desc: '练习、记忆、专注', image: '/assets/home/category-study.webp', tone: 2 },
  { name: '我的鸭', desc: '收藏与个人小工具', image: '/assets/home/category-mine.webp', tone: 3 }
];
const ACTIONS = ['vote', 'signup', 'draw', 'truth'].map((id) => { const t = TOOLS.find((x) => x.id === id); return Object.assign({}, t, { name: id === 'truth' ? '真心话' : t.name }); });
let continueDismissed = false;
const TYPE_LABEL = { vote: '群投票', signup: '报名接龙', draw: '随机抽奖', form: '收集表', checkin: '群打卡', grouping: '随机分组', ledger: 'AA记账', freetime: '空闲对照', checklist: '共享清单' };
function fmtDeadline(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p2 = (n) => String(n).padStart(2, '0');
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' 截止';
}
Page({
  data: {
    actions: ACTIONS,
    searchPlaceholder: '搜 AA、投票、接龙',
    search: { query: '', active: false, rows: [], showNoResult: false },
    categoryCards: CATEGORIES.map((c) => Object.assign({}, c, { expanded: false, tools: TOOLS.filter((t) => t.category === c.name), toolCount: TOOLS.filter((t) => t.category === c.name).length })),
    recent: [], hasRecent: false,
    continueItem: null, loadError: false
  },
  onShow() { this.loadContinue(); this.loadRecent(); },
  loadRecent() {
    let ids = [];
    try { ids = wx.getStorageSync('recentTools') || []; } catch (e) {}
    const recent = ids.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean).slice(0, 8);
    this.setData({ recent, hasRecent: recent.length > 0 });
  },
  recordRecent(id) {
    let ids = [];
    try { ids = wx.getStorageSync('recentTools') || []; } catch (e) {}
    ids = [id].concat(ids.filter((x) => x !== id)).slice(0, 8);
    try { wx.setStorageSync('recentTools', ids); } catch (e) {}
  },
  loadContinue() {
    if (continueDismissed) { this.setData({ continueItem: null, loadError: false }); return; }
    const pick = (lists) => {
      const seen = {}; const actives = [];
      lists.forEach((items) => (items || []).forEach((a) => { if (a && a.status === 'active' && !seen[a.id]) { seen[a.id] = 1; actives.push(a); } }));
      actives.sort((x, y) => y.id - x.id);
      const top = actives[0];
      if (!top) return null;
      return Object.assign({}, top, { type_label: TYPE_LABEL[top.type] || '群活动', deadline_text: fmtDeadline(top.deadline) });
    };
    Promise.all([
      api.request('GET', '/my/activities?role=creator').then((d) => d.items).catch(() => null),
      api.request('GET', '/my/activities?role=participant').then((d) => d.items).catch(() => null)
    ]).then((lists) => {
      if (continueDismissed) return;
      if (lists[0] === null && lists[1] === null) { this.setData({ loadError: true }); return; }
      this.setData({ continueItem: pick(lists), loadError: false });
    });
  },
  retryContinue() { this.loadContinue(); },
  closeContinue() { continueDismissed = true; this.setData({ continueItem: null, loadError: false }); },
  onSearchInput(e) {
    const q = (e.detail.value || '').trim();
    if (!q) { this.setData({ search: { query: '', active: false, rows: [], showNoResult: false } }); return; }
    const rows = TOOLS.filter((t) => (t.name + t.category + t.purpose + t.kw).indexOf(q) >= 0 || q.toLowerCase() === 'aa' && t.id === 'ledger');
    this.setData({ search: { query: q, active: true, rows, showNoResult: rows.length === 0 } });
  },
  onClearSearch() { this.setData({ search: { query: '', active: false, rows: [], showNoResult: false } }); },
  onCategoryTap(e) {
    const name = e.currentTarget.dataset.category;
    this.setData({ categoryCards: this.data.categoryCards.map((c) => Object.assign({}, c, { expanded: c.name === name ? !c.expanded : false })) });
  },
  onToolTap(e) {
    const tool = TOOLS.find((t) => t.id === e.currentTarget.dataset.tool);
    if (!tool) return;
    this.recordRecent(tool.id);
    wx.navigateTo({ url: tool.url });
  },
  onOpenHub() { wx.switchTab({ url: '/pages/tools/index' }); },
  open(e) { wx.navigateTo({ url: '/pages/activity/index?token=' + e.currentTarget.dataset.token }); },
  onShareAppMessage() { return { title: '有点用鸭：投票、收集、打卡、记账一键搞定', path: '/pages/index/index' }; }
});
