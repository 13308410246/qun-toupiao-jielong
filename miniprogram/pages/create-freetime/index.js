const api = require('../../utils/api');

const SLOT_OPTIONS = ['上午', '中午', '下午', '晚上'];
const DAY_OPTIONS = [3, 5, 7, 10, 14];

function dateStr(offsetDays) {
  const d = new Date(Date.now() + offsetDays * 24 * 3600 * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
}

Page({
  data: {
    submitting: false, title: '', description: '', startDate: dateStr(1),
    minDate: dateStr(0), maxDate: dateStr(15), dayOptions: DAY_OPTIONS, days: 7,
    slotOptions: SLOT_OPTIONS, selectedSlots: { '上午': true, '下午': true, '晚上': true }
  },
  onTitle(e){this.setData({title:e.detail.value});},
  onDesc(e){this.setData({description:e.detail.value});},
  onStartDate(e){this.setData({startDate:e.detail.value});},
  onDays(e){this.setData({days:Number(e.currentTarget.dataset.days)});},
  toggleSlot(e){
    const sel = Object.assign({}, this.data.selectedSlots);
    const s = e.currentTarget.dataset.slot;
    sel[s] = !sel[s];
    this.setData({ selectedSlots: sel });
  },
  submit() {
    if (this.data.submitting) return;
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const slots = SLOT_OPTIONS.filter((s) => this.data.selectedSlots[s]);
    if (!slots.length) return wx.showToast({title:'至少选择一个时段',icon:'none'});
    const start = new Date(this.data.startDate + 'T00:00:00');
    if (isNaN(start)) return wx.showToast({title:'请选择开始日期',icon:'none'});
    if (this.data.startDate < dateStr(0)) return wx.showToast({title:'开始日期不能早于今天',icon:'none'});
    const dates = [];
    for (let i = 0; i < this.data.days; i++) {
      const d = new Date(start.getTime() + i * 24 * 3600 * 1000);
      const p = (n) => String(n).padStart(2, '0');
      dates.push(d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()));
    }
    // 截止为最后一天结束前（且在后端 30 天上限内）
    const deadline = new Date(start.getTime() + this.data.days * 24 * 3600 * 1000 - 3600 * 1000);
    this.setData({ submitting: true });
    api.request('POST', '/activities', {
      type: 'freetime', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: deadline.toISOString(),
      config: { dates, slots }
    }).then((d) => wx.redirectTo({ url: '/pages/activity/index?token=' + d.share_token }))
      .catch(api.toastError)
      .finally(() => this.setData({ submitting: false }));
  }
});
