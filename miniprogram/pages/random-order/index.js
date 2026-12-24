
const L = require('../../utils/local-tools');
Page({
  data: { text: '', result: [] },
  onText(e) { this.setData({ text: e.detail.value }); },
  shuffle() {
    const names = L.cleanList(this.data.text.split(/[\n,，、\s]+/));
    if (names.length < 2) { wx.showToast({ title: '至少填两个名字', icon: 'none' }); return; }
    this.setData({ result: L.shuffle(names) });
  },
  copy() { if (!this.data.result.length) return; wx.setClipboardData({ data: this.data.result.map((n, i) => (i + 1) + '. ' + n).join('\n') }); },
  onShareAppMessage() { return { title: '随机顺序：名单打乱，公平排序', path: '/pages/random-order/index' }; }
});
