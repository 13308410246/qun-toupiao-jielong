const api = require('../../utils/api');

const DAY_OPTIONS = [7, 14, 21, 30, 60, 90];

Page({
  data: { title: '', description: '', dayOptions: DAY_OPTIONS, days: 14 },
  onTitle(e){this.setData({title:e.detail.value});}, onDesc(e){this.setData({description:e.detail.value});},
  onDays(e){this.setData({days:Number(e.currentTarget.dataset.days)});},
  submit() {
    if (!this.data.title.trim()) return wx.showToast({title:'请填写标题',icon:'none'});
    const days = this.data.days;
    api.request('POST', '/activities', {
      type: 'checkin', title: this.data.title.trim(), description: this.data.description.trim(),
      deadline: new Date(Date.now() + days * 24 * 3600 * 1000).toISOString(),
      config: { days }
    }).then((d) => wx.redirectTo({ url: '/pages/activity/index?token=' + d.share_token }))
      .catch(api.toastError);
  }
});
