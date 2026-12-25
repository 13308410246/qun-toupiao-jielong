const love = require('../../utils/love-tools.js');
Page({
  data: { date: '', today: '', saved: '', days: 0, marks: [] },
  onLoad() {
    const today = love.fmtDay(new Date());
    let saved = '';
    try { saved = wx.getStorageSync('loveStartDate') || ''; } catch (e) {}
    this.setData({ today, date: saved || today, saved });
    this.refresh(saved);
  },
  refresh(saved) {
    if (!saved) { this.setData({ days: 0, marks: [] }); return; }
    this.setData({ days: love.daysTogether(saved), marks: love.milestones(saved, null, 4) });
  },
  onDate(e) { this.setData({ date: e.detail.value }); },
  save() {
    const d = this.data.date;
    if (!love.parseDay(d)) { wx.showToast({ title: '先选日期', icon: 'none' }); return; }
    if (love.daysTogether(d) < 1) { wx.showToast({ title: '日期不能在未来', icon: 'none' }); return; }
    try { wx.setStorageSync('loveStartDate', d); } catch (e) {}
    this.setData({ saved: d }); this.refresh(d);
    wx.showToast({ title: '已保存', icon: 'success' });
  },
  clear() {
    try { wx.removeStorageSync('loveStartDate'); } catch (e) {}
    this.setData({ saved: '', date: this.data.today }); this.refresh('');
  },
  onShareAppMessage() { return { title: '有点用鸭：恋爱纪念日', path: '/pages/love-anniversary/index' }; }
});
