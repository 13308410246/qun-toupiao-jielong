const api = require('../../utils/api');
Page({
  data: { created: [], joined: [] },
  onShow() {
    api.request('GET', '/my/activities?role=creator').then((d) => this.setData({ created: d.items.slice(0, 3) })).catch(() => {});
    api.request('GET', '/my/activities?role=participant').then((d) => this.setData({ joined: d.items.slice(0, 3) })).catch(() => {});
  },
  go(e) { const url = e.currentTarget.dataset.url; if (url.indexOf('/pages/records/') === 0 || url.indexOf('/pages/tools/') === 0 || url.indexOf('/pages/mine/') === 0) wx.switchTab({ url }); else wx.navigateTo({ url }); },
  open(e) { wx.navigateTo({ url: '/pages/activity/index?token=' + e.currentTarget.dataset.token }); },
  onShareAppMessage() { return { title: '群投票接龙：投票、收集、打卡、记账一键搞定', path: '/pages/index/index' }; }
});
