const api = require('../../utils/api');
Page({
  data: {
    loaded: false, loadError: false,
    createdCount: 0, joinedCount: 0, activeCount: 0,
    aboutOpen: true
  },
  onShow() { this.load(); },
  // 数据概览：我发起 + 我参与两接口统计，进行中按活动 id 去重
  load() {
    Promise.all([
      api.request('GET', '/my/activities?role=creator').then((d) => d.items || []).catch(() => null),
      api.request('GET', '/my/activities?role=participant').then((d) => d.items || []).catch(() => null)
    ]).then((lists) => {
      if (lists[0] === null || lists[1] === null) {
        // 错误条重试，不清空已有概览数字
        this.setData({ loaded: true, loadError: true });
        return;
      }
      const seen = {};
      let activeCount = 0;
      lists.forEach((items) => items.forEach((a) => {
        if (a && a.status === 'active' && !seen[a.id]) { seen[a.id] = 1; activeCount++; }
      }));
      this.setData({
        loaded: true, loadError: false,
        createdCount: lists[0].length,
        joinedCount: lists[1].length,
        activeCount
      });
    });
  },
  retry() { this.load(); },
  goHome() { wx.switchTab({ url: '/pages/index/index' }); },
  goRecords() { wx.switchTab({ url: '/pages/records/index' }); },
  toggleAbout() { this.setData({ aboutOpen: !this.data.aboutOpen }); },
  goAgreement() { wx.navigateTo({ url: '/pages/agreement/index' }); }
});
