const api = require('../../utils/api');
Page({
  data: { reasons: ['违规内容', '骚扰', '诈骗', '侵权', '其他'], reason: '违规内容', detail: '' },
  onLoad(q) { this.id = Number(q.id); },
  onReason(e) { this.setData({ reason: e.detail.value }); },
  onDetail(e) { this.setData({ detail: e.detail.value }); },
  submit() {
    api.request('POST', '/reports', { activity_id: this.id, reason: this.data.reason, detail: this.data.detail.trim() })
      .then(() => { wx.showToast({ title: '举报已提交' }); setTimeout(() => wx.navigateBack(), 800); })
      .catch(api.toastError);
  }
});
