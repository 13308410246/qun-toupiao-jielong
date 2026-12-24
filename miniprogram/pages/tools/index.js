Page({
  go(e) { wx.navigateTo({ url: e.currentTarget.dataset.url }); },
  onShareAppMessage() { return { title: '群投票接龙：群工具一键搞定', path: '/pages/index/index' }; }
});
