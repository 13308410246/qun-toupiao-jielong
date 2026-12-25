const { toolsOf, categoryByKey, recordRecent } = require('../../utils/tools-registry');
Page({
  data: { category: null, tools: [], toolCount: 0 },
  onLoad(options) {
    const category = categoryByKey(options.key || '');
    if (!category) {
      wx.showToast({ title: '分类不存在', icon: 'none' });
      setTimeout(() => wx.navigateBack({ fail: () => wx.switchTab({ url: '/pages/index/index' }) }), 600);
      return;
    }
    const tools = toolsOf(category.name);
    wx.setNavigationBarTitle({ title: category.name });
    this.setData({ category, tools, toolCount: tools.length });
  },
  onToolTap(e) {
    const tool = this.data.tools.find((t) => t.id === e.currentTarget.dataset.tool);
    if (!tool) return;
    recordRecent(tool.id);
    wx.navigateTo({ url: tool.url });
  },
  onShareAppMessage() {
    const c = this.data.category;
    return c
      ? { title: '有点用鸭 · ' + c.name + '：' + c.desc, path: '/pages/category/index?key=' + c.key }
      : { title: '有点用鸭', path: '/pages/index/index' };
  }
});
