const api = require('../../utils/api');
// 动态位关掉后本会话不回填（模块级标记，页面重进不重置）
let continueDismissed = false;
const TYPE_LABEL = {
  vote: '群投票', signup: '报名接龙', draw: '随机抽奖', form: '收集表',
  checkin: '群打卡', grouping: '随机分组', ledger: 'AA记账',
  freetime: '空闲对照', checklist: '共享清单'
};
function fmtDeadline(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const p2 = (n) => String(n).padStart(2, '0');
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + p2(d.getHours()) + ':' + p2(d.getMinutes()) + ' 截止';
}
Page({
  data: { continueItem: null, loadError: false },
  onShow() { this.loadContinue(); },
  // 动态位：最近一个进行中活动（我发起 + 我参与合并去重），有才显示
  loadContinue() {
    if (continueDismissed) { this.setData({ continueItem: null, loadError: false }); return; }
    const pick = (lists) => {
      const seen = {};
      const actives = [];
      lists.forEach((items) => (items || []).forEach((a) => {
        if (a && a.status === 'active' && !seen[a.id]) { seen[a.id] = 1; actives.push(a); }
      }));
      actives.sort((x, y) => y.id - x.id);
      const top = actives[0];
      if (!top) return null;
      return Object.assign({}, top, {
        type_label: TYPE_LABEL[top.type] || '群活动',
        deadline_text: fmtDeadline(top.deadline)
      });
    };
    Promise.all([
      api.request('GET', '/my/activities?role=creator').then((d) => d.items).catch(() => null),
      api.request('GET', '/my/activities?role=participant').then((d) => d.items).catch(() => null)
    ]).then((lists) => {
      if (continueDismissed) return;
      if (lists[0] === null && lists[1] === null) {
        // 错误条内嵌，不清空已有动态卡
        this.setData({ loadError: true });
        return;
      }
      this.setData({ continueItem: pick(lists), loadError: false });
    });
  },
  retryContinue() { this.loadContinue(); },
  closeContinue() {
    continueDismissed = true;
    this.setData({ continueItem: null, loadError: false });
  },
  go(e) { const url = e.currentTarget.dataset.url; if (url.indexOf('/pages/records/') === 0 || url.indexOf('/pages/tools/') === 0 || url.indexOf('/pages/mine/') === 0) wx.switchTab({ url }); else wx.navigateTo({ url }); },
  open(e) { wx.navigateTo({ url: '/pages/activity/index?token=' + e.currentTarget.dataset.token }); },
  onShareAppMessage() { return { title: '群投票接龙：投票、收集、打卡、记账一键搞定', path: '/pages/index/index' }; }
});
