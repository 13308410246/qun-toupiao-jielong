const api = require('../../utils/api');
// 复刻 Miles「有点用鸭」主页：hero → 搜索 → 四主动作 → 动态位 → 最近使用 → 分类卡（点击进分类页）→ 查看全部工具
const { TOOLS, CATEGORIES, toolsOf, recordRecent } = require('../../utils/tools-registry');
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
    categoryCards: CATEGORIES.map((c) => Object.assign({}, c, { toolCount: toolsOf(c.name).length })),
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
  onCategoryTap(e) { wx.navigateTo({ url: '/pages/category/index?key=' + e.currentTarget.dataset.key }); },
  onToolTap(e) {
    const tool = TOOLS.find((t) => t.id === e.currentTarget.dataset.tool);
    if (!tool) return;
    recordRecent(tool.id);
    wx.navigateTo({ url: tool.url });
  },
  onOpenHub() { wx.switchTab({ url: '/pages/tools/index' }); },
  open(e) { wx.navigateTo({ url: '/pages/activity/index?token=' + e.currentTarget.dataset.token }); },
  onShareAppMessage() { return { title: '有点用鸭：投票、收集、打卡、记账一键搞定', path: '/pages/index/index' }; }
});
