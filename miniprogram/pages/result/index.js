const api = require('../../utils/api');
const ad = require('../../utils/ad');

function fmt(n) { return Number(n || 0).toFixed(2); }
// 记账金额预格式化（WXML 不能调函数）
function prepare(act) {
  if (act && act.type === 'ledger' && act.ledger) {
    const l = act.ledger;
    l.total_text = fmt(l.total);
    (l.balances || []).forEach((b) => {
      const v = Number(b.balance || 0);
      b.balance_text = (v > 0 ? '+' : '') + fmt(v);
    });
    (l.transfers || []).forEach((t) => { t.amount_text = fmt(t.amount); });
    (l.entries || []).forEach((e) => {
      e.amount_text = fmt(e.amount);
      e.participants_text = (e.participants || []).join('、');
    });
  }
  if (act && act.type === 'freetime' && act.freetime) {
    (act.freetime.best || []).forEach((b) => {
      b.label = b.date.slice(5) + ' ' + b.slot;
      b.names_text = (b.names || []).join('、');
    });
  }
  return act;
}

Page({
  data: { act: null, draw: null },
  onLoad(q) { this.token = q.token; },
  onShow() { this.load(); },
  load() {
    api.request('GET', '/activities/' + this.token).then((act) => {
      this.setData({ act: prepare(act) });
      if (act.type === 'draw') {
        api.request('GET', '/activities/' + act.id + '/draw-result')
          .then((draw) => this.setData({ draw })).catch(() => this.setData({ draw: null }));
      }
    }).catch(api.toastError);
  },
  doDraw() {
    api.request('POST', '/activities/' + this.data.act.id + '/draw', {})
      .then(() => this.load()).catch(api.toastError);
  },
  closeAct() {
    api.request('POST', '/activities/' + this.data.act.id + '/close', {})
      .then(() => this.load()).catch(api.toastError);
  },
  exportList() {
    // 导出为发起人高级功能：激励视频解锁后由后端核销，再下载 CSV（正式版升级 Excel 签名链接）
    const act = this.data.act;
    ad.unlockByRewardedVideo('export', act.id).then(() => {
      wx.downloadFile({
        url: api.config.apiBase + '/activities/' + act.id + '/export',
        header: { Authorization: 'Bearer ' + wx.getStorageSync('token') },
        success: (r) => wx.openDocument({ filePath: r.tempFilePath, showMenu: true }),
        fail: () => wx.showToast({ title: '导出失败', icon: 'none' })
      });
    }).catch(api.toastError);
  },
  onShareAppMessage() {
    const act = this.data.act || {};
    return { title: act.title || '群投票接龙', path: '/pages/activity/index?token=' + this.token };
  }
});
