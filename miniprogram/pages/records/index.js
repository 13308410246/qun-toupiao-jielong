const api = require('../../utils/api');
Page({
  data: { role: 'creator', items: [] },
  onShow() { this.load(); },
  load() {
    api.request('GET', '/my/activities?role=' + this.data.role)
      .then((d) => this.setData({ items: d.items })).catch(api.toastError);
  },
  switchRole(e) { this.setData({ role: e.currentTarget.dataset.role }, () => this.load()); },
  open(e) { wx.navigateTo({ url: '/pages/activity/index?token=' + e.currentTarget.dataset.token }); },
  closeAct(e) {
    api.request('POST', '/activities/' + e.currentTarget.dataset.id + '/close', {})
      .then(() => this.load()).catch(api.toastError);
  },
  delAct(e) {
    wx.showModal({ title: '删除活动', content: '删除后群友将无法打开，确认删除？', success: (r) => {
      if (r.confirm) api.request('DELETE', '/activities/' + e.currentTarget.dataset.id)
        .then(() => this.load()).catch(api.toastError);
    }});
  },
  goAgreement() { wx.navigateTo({ url: '/pages/agreement/index' }); }
});
