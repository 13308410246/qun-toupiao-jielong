const api = require('../../utils/api');

Page({
  data: { submitting: false, title: '', description: '', kind: 'shopping', itemsText: '' },
  onTitle(e){this.setData({title:e.detail.value});},
  onDesc(e){this.setData({description:e.detail.value});},
  onKind(e){this.setData({kind:e.currentTarget.dataset.kind});},
  onItems(e){this.setData({itemsText:e.detail.value});},
  submit() {
    if (this.data.submitting) return;
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const items = this.data.itemsText.split('\n').map((s) => s.trim()).filter(Boolean);
    if (items.length > 50) return wx.showToast({title:'初始条目最多 50 条',icon:'none'});
    if (items.some((t) => t.length > 50)) return wx.showToast({title:'每条条目不超过 50 字',icon:'none'});
    this.setData({ submitting: true });
    api.request('POST', '/activities', {
      type: 'checklist', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
      config: { kind: this.data.kind, items }
    }).then((d) => wx.redirectTo({ url: '/pages/activity/index?token=' + d.share_token }))
      .catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  }
});
