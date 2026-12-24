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
    const f = act.freetime;
    const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    f.date_rows = (f.dates || []).map((date) => ({
      date,
      label: date.slice(5) + ' ' + week[new Date(date + 'T00:00:00').getDay()],
      cells: (f.slots || []).map((slot) => ({ slot, key: date + '|' + slot }))
    }));
    (f.best || []).forEach((b) => {
      b.label = b.date.slice(5) + ' ' + b.slot;
      b.names_text = (b.names || []).join('、');
    });
    (f.submissions || []).forEach((s) => { s.slot_count = (s.slots || []).length; });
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
function ledgerMembers(act, extra) {
  const seen = {}; const list = [];
  const push = (name) => { if (name && !seen[name]) { seen[name] = true; list.push(name); } };
  ((act.config && act.config.members) || []).forEach(push);
  if (act.ledger) (act.ledger.entries || []).forEach((e) => { push(e.payer); (e.participants || []).forEach(push); });
  (extra || []).forEach(push);
  return list;
}

Page({
  data: { act: null, loading: true, loadError: '', submitting: false, selected: {}, name: '', count: 1, remark: '',
          formAnswers: [], checkinName: '',
          members: [], payer: '', amount: '', ledgerRemark: '', selectedMembers: {}, newMember: '',
          freetimeName: '', mySlots: {}, checklistText: '', checklistName: '' },
  onLoad(q) {
    this.token = q.token;
    if (!this.token) { this.setData({ loading: false, loadError: '链接不完整，无法打开这个活动' }); return; }
    this.load();
  },
  onShow() { if (this.token) this.load(); },
  load() {
    if (!this.token) { this.setData({ loading: false, loadError: '链接不完整，无法打开这个活动' }); return; }
    this.setData({ loading: !this.data.act, loadError: '' });
    api.request('GET', '/activities/' + this.token).then((act) => {
      prepare(act); prepareVote(act);
      const patch = { act, loading: false, loadError: '' };
      if (act.type === 'vote' && act.my_participation) {
        const sel = {};
        (act.my_option_ids || []).forEach((id) => { sel[id] = true; });
        patch.selected = sel;
      }
      if (act.type === 'form' && act.config && act.config.fields &&
          this.data.formAnswers.length !== act.config.fields.length) {
        patch.formAnswers = act.config.fields.map(() => '');
      }
      if (act.type === 'ledger') patch.members = ledgerMembers(act, this.data.members);
      if (act.type === 'freetime' && act.freetime && !this._slotsInit) {
        // 首次加载回填我已提交的时段，之后以本地勾选为准（可修改再提交）
        const sel = {};
        (act.freetime.my_slots || []).forEach((k) => { sel[k] = true; });
        patch.mySlots = sel;
        this._slotsInit = true;
      }
      this.setData(patch);
    }).catch((e) => {
      this.setData({ loading: false, loadError: (e && e.message) || '加载失败，请检查网络后重试' });
      if (this.data.act) api.toastError(e);
    });
  },
  toggleOption(e) {
    const act = this.data.act;
    if (!act || act.status !== 'active' || act.my_participation) return;
    const id = e.currentTarget.dataset.id;
    const sel = Object.assign({}, this.data.selected);
    if (act.config.mode === 'single') { this.setData({ selected: { [id]: true } }); return; }
    if (!sel[id]) {
      const max = act.config.maxChoices || (act.options || []).length;
      const chosen = Object.keys(sel).filter((k) => sel[k]).length;
      if (chosen >= max) return wx.showToast({ title: '最多选 ' + max + ' 项', icon: 'none' });
    }
    sel[id] = !sel[id]; this.setData({ selected: sel });
  },
  onName(e){this.setData({name:e.detail.value});},
  onCount(e){this.setData({count:Number(e.detail.value)||1});},
  onRemark(e){this.setData({remark:e.detail.value});},
  participate() {
    if (this.data.submitting) return;
    const act = this.data.act; let body = {};
    if (act.type === 'vote') {
      body.option_ids = Object.keys(this.data.selected).filter((k) => this.data.selected[k]).map(Number);
      if (!body.option_ids.length) return wx.showToast({title:'请先选择',icon:'none'});
    } else {
      if (!this.data.name.trim()) return wx.showToast({title:'请填写姓名',icon:'none'});
      body = { name: this.data.name.trim(), count: this.data.count, remark: this.data.remark.trim() };
    }
    this.setData({ submitting: true });
    api.request('POST', '/activities/' + act.id + '/participate', body)
      .then(() => { wx.showToast({title: act.type === 'vote' ? '投票成功' : '参与成功'}); this.load(); })
      .catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  },
  /* ---------- 收集表 ---------- */
  onAnswer(e){const a=this.data.formAnswers.slice();a[e.currentTarget.dataset.i]=e.detail.value;this.setData({formAnswers:a});},
  onChoice(e){const a=this.data.formAnswers.slice();a[e.currentTarget.dataset.i]=e.currentTarget.dataset.v;this.setData({formAnswers:a});},
  submitForm() {
    const act = this.data.act;
    const fields = (act.config && act.config.fields) || [];
    const answers = fields.map((f, i) => String(this.data.formAnswers[i] || '').trim());
    for (let i = 0; i < fields.length; i++) {
      if (fields[i].required && !answers[i])
        return wx.showToast({title:'请填写「' + fields[i].label + '」',icon:'none'});
      if (fields[i].type === 'number' && answers[i] && isNaN(Number(answers[i])))
        return wx.showToast({title:'「' + fields[i].label + '」请填数字',icon:'none'});
    }
    api.request('POST', '/activities/' + act.id + '/participate', { answers })
      .then(() => { wx.showToast({title:'提交成功'}); this.load(); }).catch(api.toastError);
  },
  exportList() {
    // 导出为发起人高级功能：激励视频解锁后由后端核销，再下载 CSV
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
  /* ---------- 群打卡 ---------- */
  onCheckinName(e){this.setData({checkinName:e.detail.value});},
  doCheckin() {
    const name = this.data.checkinName.trim();
    if (!name) return wx.showToast({title:'请填写姓名',icon:'none'});
    api.request('POST', '/activities/' + this.data.act.id + '/checkin', { name })
      .then((d) => {
        wx.showToast({title:'打卡成功，连续 ' + (d.streak || 1) + ' 天', icon:'none'});
        this.load();
      }).catch(api.toastError);
  },
  /* ---------- AA记账 ---------- */
  onPayer(e){this.setData({payer:e.detail.value});},
  setPayer(e){this.setData({payer:e.currentTarget.dataset.name});},
  onAmount(e){this.setData({amount:e.detail.value});},
  onLedgerRemark(e){this.setData({ledgerRemark:e.detail.value});},
  toggleMember(e){
    const sel = Object.assign({}, this.data.selectedMembers);
    const name = e.currentTarget.dataset.name;
    sel[name] = !sel[name]; this.setData({ selectedMembers: sel });
  },
  onNewMember(e){this.setData({newMember:e.detail.value});},
  addMember() {
    const name = this.data.newMember.trim();
    if (!name) return wx.showToast({title:'请填写成员姓名',icon:'none'});
    const members = this.data.members.slice();
    if (members.indexOf(name) === -1) members.push(name);
    const sel = Object.assign({}, this.data.selectedMembers); sel[name] = true;
    this.setData({ members, selectedMembers: sel, newMember: '' });
  },
  submitEntry() {
    if (this.data.submitting) return;
    const payer = this.data.payer.trim();
    const amount = Number(this.data.amount);
    const participants = this.data.members.filter((m) => this.data.selectedMembers[m]);
    if (!payer) return wx.showToast({title:'请填写付款人',icon:'none'});
    if (!amount || amount <= 0) return wx.showToast({title:'请填写正确金额',icon:'none'});
    if (!participants.length) return wx.showToast({title:'请选择分摊成员',icon:'none'});
    this.setData({ submitting: true });
    api.request('POST', '/activities/' + this.data.act.id + '/ledger/entries', {
      payer, amount, participants, remark: this.data.ledgerRemark.trim()
    }).then(() => {
      wx.showToast({title:'已记一笔'});
      this.setData({ amount: '', ledgerRemark: '' });
      this.load();
    }).catch(api.toastError).finally(() => this.setData({ submitting: false }));
  },
  delEntry(e) {
    const entryId = e.currentTarget.dataset.id;
    wx.showModal({ title: '删除条目', content: '删除后结算会重新计算，确认删除？', success: (r) => {
      if (r.confirm) api.request('DELETE', '/activities/' + this.data.act.id + '/ledger/entries/' + entryId)
        .then(() => this.load()).catch(api.toastError);
    }});
  },
  /* ---------- 空闲对照 ---------- */
  onFreetimeName(e){this.setData({freetimeName:e.detail.value});},
  toggleSlot(e){
    const key = e.currentTarget.dataset.key;
    const sel = Object.assign({}, this.data.mySlots);
    sel[key] = !sel[key];
    this.setData({ mySlots: sel });
  },
  submitFreetime() {
    if (this.data.submitting) return;
    const name = this.data.freetimeName.trim();
    if (!name) return wx.showToast({title:'请填写姓名',icon:'none'});
    const slots = Object.keys(this.data.mySlots).filter((k) => this.data.mySlots[k]);
    this.setData({ submitting: true });
    api.request('POST', '/activities/' + this.data.act.id + '/freetime', { name, slots })
      .then(() => { wx.showToast({title:'已提交空闲时段'}); this.load(); }).catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  },
  /* ---------- 共享清单 ---------- */
  onChecklistText(e){this.setData({checklistText:e.detail.value});},
  onChecklistName(e){this.setData({checklistName:e.detail.value});},
  addChecklistItem() {
    if (this.data.submitting) return;
    const text = this.data.checklistText.trim();
    if (!text) return wx.showToast({title:'请填写条目',icon:'none'});
    this.setData({ submitting: true });
    api.request('POST', '/activities/' + this.data.act.id + '/checklist/items', { text })
      .then(() => { this.setData({ checklistText: '' }); this.load(); }).catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  },
  toggleChecklistItem(e) {
    if (this.data.submitting) return;
    const id = e.currentTarget.dataset.id;
    const done = e.currentTarget.dataset.done;
    api.request('POST', '/activities/' + this.data.act.id + '/checklist/items/' + id + '/toggle',
      { done: !done, name: this.data.checklistName.trim() })
      .then(() => this.load()).catch(api.toastError);
  },
  delChecklistItem(e) {
    const id = e.currentTarget.dataset.id;
    wx.showModal({ title: '删除条目', content: '确认删除这条吗？', success: (r) => {
      if (r.confirm) api.request('DELETE', '/activities/' + this.data.act.id + '/checklist/items/' + id)
        .then(() => this.load()).catch(api.toastError);
    }});
  },
  goResult() { wx.navigateTo({ url: '/pages/result/index?token=' + this.token }); },
  goReport() { wx.navigateTo({ url: '/pages/report/index?id=' + this.data.act.id }); },
  onShareAppMessage() {
    const act = this.data.act || {};
    return { title: act.title || '群投票接龙', path: '/pages/activity/index?token=' + this.token };
  }
});
