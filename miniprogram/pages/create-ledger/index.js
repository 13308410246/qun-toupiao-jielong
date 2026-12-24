const api = require('../../utils/api');

function parseMembers(text) {
  const seen = {};
  return (text || '').split(/[\n,，、;；\s]+/).map((s) => s.trim()).filter((s) => {
    if (!s || seen[s]) return false;
    seen[s] = true; return true;
  });
}

Page({
  data: { submitting: false, title: '', description: '', membersText: '' },
  onTitle(e){this.setData({title:e.detail.value});}, onDesc(e){this.setData({description:e.detail.value});},
  onMembers(e){this.setData({membersText:e.detail.value});},
  submit() {
    if (this.data.submitting) return;
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    this.setData({ submitting: true });
    api.request('POST', '/activities', {
      type: 'ledger', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: new Date(Date.now() + 90 * 24 * 3600 * 1000).toISOString(),
      config: { members: parseMembers(this.data.membersText) }
    }).then((d) => wx.redirectTo({ url: '/pages/activity/index?token=' + d.share_token }))
      .catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  }
});
