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

// 群投票展示预处理（WXML 不能调函数）：模式/匿名/可见性文案、总票数、我的选择、领先标记、截止时间
function prepareVote(act) {
  if (!act || act.type !== 'vote') return act;
  const cfg = act.config || {};
  const opts = act.options || [];
  const myIds = ((act.my_participation && act.my_participation.payload &&
    act.my_participation.payload.option_ids) || []).map(Number);
  act.my_option_ids = myIds;
  act.vote_mode_text = cfg.mode === 'multiple'
    ? '多选 · 最多选 ' + (cfg.maxChoices || opts.length) + ' 项' : '单选';
  act.vote_anon_text = cfg.anonymous ? '匿名投票' : '实名投票';
  act.vote_visibility_text = cfg.resultVisibility === 'after_deadline' ? '截止后公布结果' : '投票后可见结果';
  act.results_hidden = opts.length > 0 && opts.every((o) => o.vote_count === null || o.vote_count === undefined);
  act.total_votes = act.results_hidden ? null : opts.reduce((s, o) => s + (o.vote_count || 0), 0);
  const max = opts.reduce((m, o) => Math.max(m, o.vote_count || 0), 0);
  opts.forEach((o) => {
    o.is_mine = myIds.indexOf(Number(o.id)) !== -1;
    o.is_leading = !act.results_hidden && max > 0 && o.vote_count === max;
  });
  if (act.deadline) {
    const d = new Date(act.deadline);
    const pad = (n) => (n < 10 ? '0' : '') + n;
    act.deadline_text = (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
    const diff = d.getTime() - Date.now();
    if (diff <= 0) act.remaining_text = '已截止';
    else if (diff >= 86400000) act.remaining_text = '还剩 ' + Math.ceil(diff / 86400000) + ' 天';
    else if (diff >= 3600000) act.remaining_text = '还剩 ' + Math.ceil(diff / 3600000) + ' 小时';
    else act.remaining_text = '还剩 ' + Math.max(1, Math.ceil(diff / 60000)) + ' 分钟';
  }
  return act;
}

Page({
  data: { act: null, draw: null, loading: true, loadError: '' },
  onLoad(q) {
    this.token = q.token;
    if (!this.token) this.setData({ loading: false, loadError: '链接不完整，无法打开这个活动' });
  },
  onShow() { this.load(); },
  load() {
    if (!this.token) { this.setData({ loading: false, loadError: '链接不完整，无法打开这个活动' }); return; }
    this.setData({ loading: !this.data.act, loadError: '' });
    api.request('GET', '/activities/' + this.token).then((act) => {
      this.setData({ act: prepareVote(prepare(act)), loading: false, loadError: '' });
      if (act.type === 'draw') {
        api.request('GET', '/activities/' + act.id + '/draw-result')
          .then((draw) => this.setData({ draw })).catch(() => this.setData({ draw: null }));
      }
    }).catch((e) => {
      this.setData({ loading: false, loadError: (e && e.message) || '加载失败，请检查网络后重试' });
      if (this.data.act) api.toastError(e);
    });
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
